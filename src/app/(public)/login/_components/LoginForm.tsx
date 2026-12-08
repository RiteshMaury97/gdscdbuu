"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import Brackets from "@/components/Brackets";
import type { User } from "firebase/auth";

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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const sessionInProgress = useRef(false);

  const finishSignIn = useCallback(async (user: User) => {
    if (sessionInProgress.current) return;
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
    } catch {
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
      const code = (cause as { code?: string }).code;
      setError(
        code === "auth/user-not-found" || code === "auth/invalid-credential"
          ? "No account was found for these details. Please create an account first."
          : code === "auth/wrong-password"
            ? "Incorrect email or password."
            : cause instanceof Error
              ? cause.message
              : "Could not sign in. Please try again.",
      );
      setSigningIn(false);
    }
  }

  if (checking) {
    return (
      <p className="mx-auto min-h-[60vh] max-w-md px-5 py-24 text-center text-mute">
        Checking your sign-in…
      </p>
    );
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 text-center">
      <Brackets className="h-12" />
      <h1 className="mt-6 text-3xl font-semibold">Log in to GDG DBUU</h1>
      <p className="mt-2 text-mute">
        Sign in with your email and password or Google account.
      </p>
      <form
        onSubmit={signInWithEmail}
        className="mt-7 w-full space-y-3 text-left"
      >
        <label className="block text-sm font-medium" htmlFor="login-email">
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
        <label
          className="block pt-1 text-sm font-medium"
          htmlFor="login-password"
        >
          Password
        </label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
        />
        <div className="text-right">
          <Link
            href="/forgot-password"
            className="text-sm text-gblue hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <button
          type="submit"
          disabled={signingIn || !isFirebaseConfigured}
          className="w-full rounded-full bg-gblue px-7 py-3 font-medium text-on-blue hover:bg-gblue/90 disabled:opacity-60"
        >
          {signingIn ? "Signing in…" : "Log in with email"}
        </button>
      </form>
      {error.includes("create an account first") && (
        <p className="mt-2 text-sm text-mute">
          New to GDG DBUU?{" "}
          <Link
            href={`/register?next=${encodeURIComponent(getSafeNext())}`}
            className="font-medium text-gblue hover:underline"
          >
            Create an account
          </Link>
        </p>
      )}
      <div className="my-5 flex w-full items-center gap-3 text-xs text-mute">
        <span className="h-px flex-1 bg-line" />
        OR
        <span className="h-px flex-1 bg-line" />
      </div>
      <button
        onClick={signIn}
        disabled={signingIn || !isFirebaseConfigured}
        className="mt-8 w-full rounded-full bg-gblue px-7 py-3 font-medium text-on-blue hover:bg-gblue/90 disabled:opacity-60"
      >
        {signingIn ? "Signing in…" : "Continue with Google"}
      </button>
      {!isFirebaseConfigured && (
        <p role="status" className="mt-3 text-sm text-mute">
          Sign-in is temporarily unavailable. Please contact the chapter team.
        </p>
      )}
      <p role="alert" className="mt-3 min-h-6 text-gred">
        {error}
      </p>
      <Link href="/" className="mt-4 text-sm text-gblue hover:underline">
        Back to home
      </Link>
    </div>
  );
}
