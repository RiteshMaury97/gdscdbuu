"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  getMultiFactorResolver,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  TotpMultiFactorGenerator,
  type MultiFactorError,
  type MultiFactorResolver,
} from "firebase/auth";
import { ArrowLeft } from "lucide-react";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import Brackets from "@/components/Brackets";
import type { User } from "firebase/auth";
import styles from "@/components/AuthFormMotion.module.css";
import { getLoginErrorMessage } from "@/lib/login-error";

function getSafeNext() {
  const next =
    new URLSearchParams(window.location.search).get("next") || "/dashboard";
  return next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/\\")
    ? next
    : "/dashboard";
}

export default function Login() {
  const [checking, setChecking] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState("");
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mfaResolver, setMfaResolver] = useState<MultiFactorResolver | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const sessionInProgress = useRef(false);

  function captureMfaChallenge(cause: unknown) {
    if (
      cause &&
      typeof cause === "object" &&
      "code" in cause &&
      cause.code === "auth/multi-factor-auth-required"
    ) {
      const resolver = getMultiFactorResolver(auth, cause as MultiFactorError);
      if (
        resolver.hints.some(
          (hint) => hint.factorId === TotpMultiFactorGenerator.FACTOR_ID,
        )
      ) {
        setMfaResolver(resolver);
        setError("Enter the current code from your authenticator app.");
        return true;
      }
    }
    return false;
  }

  async function verifyMfa(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const resolver = mfaResolver;
    const hint = resolver?.hints.find(
      (item) => item.factorId === TotpMultiFactorGenerator.FACTOR_ID,
    );
    if (!resolver || !hint || !/^\d{6}$/.test(mfaCode)) {
      setError("Enter a valid six-digit authenticator code.");
      return;
    }
    setSigningIn(true);
    setError("");
    try {
      const credential = await resolver.resolveSignIn(
        TotpMultiFactorGenerator.assertionForSignIn(hint.uid, mfaCode),
      );
      setMfaResolver(null);
      await finishSignIn(credential.user);
    } catch {
      setError("That code was not accepted. Check the code and try again.");
      setSigningIn(false);
    }
  }

  const finishSignIn = useCallback(async (user: User) => {
    if (sessionInProgress.current) return;
    if (!user.emailVerified) {
      setVerificationRequired(true);
      setVerificationMessage("");
      setChecking(false);
      setSigningIn(false);
      return;
    }
    sessionInProgress.current = true;
    setSigningIn(true);
    setError("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "same-origin",
        signal: AbortSignal.timeout(20000),
        headers: { authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          result?.error || "Could not create your sign-in session.",
        );
      }
      window.location.replace(getSafeNext());
    } catch (cause) {
      sessionInProgress.current = false;
      setError(
        cause instanceof DOMException && cause.name === "TimeoutError"
          ? "Sign-in is taking longer than expected. Please try again."
          : cause instanceof Error
            ? cause.message
            : "Could not create your sign-in session. Please try again.",
      );
      setChecking(false);
      setSigningIn(false);
    }
  }, []);

  async function resendVerification() {
    const user = auth.currentUser;
    if (!user) {
      setError("Sign in again to request a verification link.");
      setVerificationRequired(false);
      return;
    }
    setSigningIn(true);
    setError("");
    try {
      await sendEmailVerification(user);
      setVerificationMessage(`Verification link sent to ${user.email}.`);
    } catch {
      setError("Could not send the verification email. Please try again later.");
    } finally {
      setSigningIn(false);
    }
  }

  async function continueAfterVerification() {
    const user = auth.currentUser;
    if (!user) {
      setVerificationRequired(false);
      setError("Log in again after verifying your email.");
      return;
    }
    setSigningIn(true);
    setError("");
    try {
      await reload(user);
      if (!user.emailVerified) {
        setVerificationMessage("The email is not verified yet. Open the latest verification link and try again.");
        return;
      }
      await user.getIdToken(true);
      setVerificationRequired(false);
      await finishSignIn(user);
    } catch {
      setError("Could not check email verification. Please try again.");
    } finally {
      setSigningIn(false);
    }
  }

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setChecking(false);
      return;
    }
    return onAuthStateChanged(auth, (user) => {
      if (!user) {
        setChecking(false);
        return;
      }
      void finishSignIn(user);
    });
  }, [finishSignIn]);

  async function signIn() {
    setError("");
    setSigningIn(true);
    try {
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      await finishSignIn(credential.user);
    } catch (cause) {
      if (!captureMfaChallenge(cause))
        setError("Sign-in failed. Allow pop-ups and try again.");
      setSigningIn(false);
    }
  }

  async function signInWithEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSigningIn(true);
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );
      await finishSignIn(credential.user);
    } catch (cause) {
      if (!captureMfaChallenge(cause)) setError(getLoginErrorMessage(cause));
      setSigningIn(false);
    }
  }

  if (checking) {
    return (
      <p className="mx-auto min-h-[60vh] max-w-md px-5 py-24 text-center text-mute">
        Checking your sign-inâ€¦
      </p>
    );
  }

  return (
    <div className="grid min-h-dvh w-full lg:grid-cols-2">
      <section className="flex flex-col items-center justify-center bg-wash px-6 py-8 text-center sm:py-12 lg:min-h-dvh lg:px-12">
        <Brackets
          animated
          className={`h-20 sm:h-28 lg:h-32 ${styles.brandMark}`}
        />
        <h2 className="mt-5 text-xl font-semibold sm:mt-7 sm:text-2xl">
          GDG on Campus DBUU
        </h2>
        <p className="mt-2 max-w-sm text-sm text-mute sm:text-base">
          Learn, build and grow with developers on your campus.
        </p>
      </section>
      <main className="flex items-center justify-center px-5 py-8 sm:px-10 sm:py-12 lg:px-12">
        <div className="w-full max-w-md">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) window.history.back();
              else window.location.assign("/");
            }}
            className="mb-8 inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-gblue hover:text-gblue"
          >
            <ArrowLeft aria-hidden="true" className="size-4" /> Go back
          </button>
          <div className={styles.rise} style={{ animationDelay: "60ms" }}>
            <p className="text-sm font-medium text-gblue">Welcome back</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              Log in to GDG DBUU
            </h1>
            <p className="mt-2 text-sm text-mute sm:text-base">
              Use your email and password or your Google account.
            </p>
          </div>
          {verificationRequired ? (
            <section className="mt-7 rounded-2xl border border-line bg-card p-5" aria-labelledby="login-verify-email-title">
              <h2 id="login-verify-email-title" className="text-lg font-semibold text-ink">Verify your email to continue</h2>
              <p role="status" className="mt-2 text-sm text-mute">{verificationMessage || "Your email address needs verification before you can use your GDG DBUU account."}</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={() => void resendVerification()} disabled={signingIn} className="rounded-full border border-line px-4 py-2 text-sm font-medium text-ink disabled:opacity-60">Resend link</button>
                <button type="button" onClick={() => void continueAfterVerification()} disabled={signingIn} className="rounded-full bg-gblue px-4 py-2 text-sm font-medium text-on-blue disabled:opacity-60">I verified my email</button>
              </div>
            </section>
          ) : !mfaResolver && <form onSubmit={signInWithEmail} className="mt-7 space-y-4 text-left">
            <div className={styles.rise} style={{ animationDelay: "120ms" }}>
              <label
                className="mb-1.5 block text-sm font-medium"
                htmlFor="login-email"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
              />
            </div>
            <div className={styles.rise} style={{ animationDelay: "180ms" }}>
              <label
                className="mb-1.5 block text-sm font-medium"
                htmlFor="login-password"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-line bg-card px-4 py-3 pr-20 text-ink"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-2 my-auto h-9 rounded-lg px-3 text-sm font-medium text-gblue hover:bg-wash"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            <div
              className={`${styles.rise} text-right`}
              style={{ animationDelay: "240ms" }}
            >
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-gblue hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <button
              type="submit"
              disabled={signingIn || !isFirebaseConfigured}
              className={`${styles.lift} ${styles.rise} w-full rounded-full bg-gblue px-7 py-3 font-medium text-on-blue disabled:cursor-not-allowed disabled:opacity-60`}
              style={{ animationDelay: "300ms" }}
            >
              {signingIn ? "Signing in…" : "Log in with email"}
            </button>
          </form>}
          {!mfaResolver && <div
            className={`${styles.rise} mt-5`}
            style={{ animationDelay: "360ms" }}
          >
            <div className="mb-4 flex items-center gap-3 text-xs text-mute">
              <span className="h-px flex-1 bg-line" />
              <span>or</span>
              <span className="h-px flex-1 bg-line" />
            </div>
            <button
              type="button"
              onClick={signIn}
              disabled={signingIn || !isFirebaseConfigured}
              className={`${styles.lift} w-full rounded-full border border-line bg-card px-7 py-3 font-medium text-ink disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {signingIn ? "Signing in…" : "Continue with Google"}
            </button>
          </div>}
          {mfaResolver && (
            <form onSubmit={verifyMfa} className="mt-7 space-y-4 text-left">
              <label className="block text-sm font-medium" htmlFor="login-mfa-code">
                Authenticator code
              </label>
              <input
                id="login-mfa-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={mfaCode}
                onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, ""))}
                className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
              />
              <button
                type="submit"
                disabled={signingIn || mfaCode.length !== 6}
                className="w-full rounded-full bg-gblue px-7 py-3 font-medium text-on-blue disabled:opacity-60"
              >
                {signingIn ? "Verifying…" : "Verify and sign in"}
              </button>
              <button
                type="button"
                onClick={() => { setMfaResolver(null); setMfaCode(""); setError(""); }}
                className="w-full rounded-full border border-line bg-card px-7 py-3 font-medium text-ink"
              >
                Use another sign-in method
              </button>
            </form>
          )}
          {!isFirebaseConfigured && (
            <p role="status" className="mt-3 text-sm text-mute">
              Sign-in is temporarily unavailable. Please contact the chapter
              team.
            </p>
          )}
          <p role="alert" className="mt-3 min-h-6 text-sm text-gred">
            {error}
          </p>
          <p className="mt-5 text-center text-sm text-mute">
            New here?{" "}
            <Link
              href={`/register?next=${encodeURIComponent(getSafeNext())}`}
              className="font-medium text-gblue hover:underline"
            >
              Create an account
            </Link>
          </p>
          <p className="mt-2 text-center text-sm">
            <Link href="/" className="text-gblue hover:underline">
              <ArrowLeft aria-hidden="true" className="mr-1 inline size-4" />
              Back to home
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
