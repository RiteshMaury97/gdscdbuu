"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { auth, db, isFirebaseConfigured } from "@/lib/firebase";
import Brackets from "@/components/Brackets";
import styles from "@/components/AuthFormMotion.module.css";

export default function RegisterForm({ nextPath }: { nextPath: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [verificationPending, setVerificationPending] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const passwordStrength =
    password.length === 0
      ? 0
      : password.length < 6
        ? 1
        : password.length >= 10 &&
            /\d/.test(password) &&
            /[^a-z0-9]/i.test(password)
          ? 3
          : 2;
  const strengthHint =
    passwordStrength === 0
      ? "Use at least 6 characters."
      : passwordStrength === 1
        ? `${6 - password.length} more ${6 - password.length === 1 ? "character" : "characters"} needed.`
        : passwordStrength === 2
          ? "Good. Add numbers and symbols to make it stronger."
          : "Strong password.";
  const strengthColor =
    passwordStrength === 1
      ? "var(--gred)"
      : passwordStrength === 2
        ? "var(--gyellow)"
        : "var(--ggreen)";

  async function startSession(user: typeof auth.currentUser) {
    if (!user) throw new Error("Could not read your Google account.");
    const token = await user.getIdToken();
    const response = await fetch("/api/auth/session", {
      method: "POST",
      credentials: "same-origin",
      headers: { authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const result = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(result?.error || "Could not start your sign-in session.");
    }
    window.location.replace(nextPath);
  }

  async function registerWithGoogle() {
    setError("");
    setBusy(true);
    try {
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      const profileRef = doc(db, "platforms/gdg/users", credential.user.uid);
      const existingProfile = await getDoc(profileRef);
      if (!existingProfile.exists()) {
        const batch = writeBatch(db);
        batch.set(profileRef, {
          uid: credential.user.uid,
          displayName:
            credential.user.displayName?.trim().slice(0, 60) || "Member",
          email: credential.user.email || "",
          photoURL: credential.user.photoURL || "",
          phone: "",
          enrollmentNo: "",
          course: "",
          branch: "",
          year: 0,
          section: "",
          bio: "",
          skills: [],
          interests: [],
          github: "",
          linkedin: "",
          portfolio: "",
          newsletter: false,
          eventsAttended: [],
          certificates: [],
          status: "active",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
      await startSession(credential.user);
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      setError(
        code === "auth/popup-closed-by-user"
          ? "Google sign-up was cancelled."
          : cause instanceof Error
            ? cause.message
            : "Could not create your account with Google. Please try again.",
      );
      setBusy(false);
    }
  }

  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );
      await updateProfile(credential.user, { displayName: name.trim() });
      const batch = writeBatch(db);
      batch.set(doc(db, "platforms/gdg/users", credential.user.uid), {
        uid: credential.user.uid,
        displayName: name.trim(),
        email: credential.user.email,
        photoURL: credential.user.photoURL || "",
        phone: "",
        enrollmentNo: "",
        course: "",
        branch: "",
        year: 0,
        section: "",
        bio: "",
        skills: [],
        interests: [],
        github: "",
        linkedin: "",
        portfolio: "",
        newsletter: false,
        eventsAttended: [],
        certificates: [],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await sendEmailVerification(credential.user);
      setVerificationPending(true);
      setVerificationMessage(`Verification link sent to ${credential.user.email}.`);
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      setError(
        code === "auth/email-already-in-use"
          ? "An account already uses this email. Please log in instead."
          : code === "auth/weak-password"
            ? "Choose a password with at least 6 characters."
            : cause instanceof Error
              ? cause.message
              : "Could not create your account. Please try again.",
      );
      setBusy(false);
    }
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
          <Link
            href="/"
            className="mb-8 inline-flex items-center gap-2 rounded-full border border-line bg-card px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-gblue hover:text-gblue"
          >
            <ArrowLeft aria-hidden="true" className="size-4" /> Back to home
          </Link>
          <div className={styles.rise} style={{ animationDelay: "60ms" }}>
            <p className="text-sm font-medium text-gblue">Join the community</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              Create your account
            </h1>
            <p className="mt-2 text-sm text-mute sm:text-base">
              Use your email or continue with Google.
            </p>
          </div>
          {verificationPending ? (
            <section className="mt-7 rounded-2xl border border-line bg-card p-5" aria-labelledby="verify-email-title">
              <h2 id="verify-email-title" className="text-lg font-semibold text-ink">Verify your email</h2>
              <p role="status" className="mt-2 text-sm text-mute">{verificationMessage} Open the link in that message, then log in to continue.</p>
              <Link href={`/login?next=${encodeURIComponent(nextPath)}`} className="mt-4 inline-flex rounded-full bg-gblue px-5 py-2.5 text-sm font-medium text-on-blue">Go to log in</Link>
            </section>
          ) : <form onSubmit={register} className="mt-7 space-y-4 text-left">
            <div className={styles.rise} style={{ animationDelay: "120ms" }}>
              <label
                htmlFor="register-name"
                className="mb-1.5 block text-sm font-medium"
              >
                Full name
              </label>
              <input
                id="register-name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={60}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
              />
            </div>
            <div className={styles.rise} style={{ animationDelay: "180ms" }}>
              <label
                htmlFor="register-email"
                className="mb-1.5 block text-sm font-medium"
              >
                Email
              </label>
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
              />
            </div>
            <div className={styles.rise} style={{ animationDelay: "240ms" }}>
              <label
                htmlFor="register-password"
                className="mb-1.5 block text-sm font-medium"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="register-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={6}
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
              <div
                className="mt-2 h-1 overflow-hidden rounded-full bg-wash"
                role="meter"
                aria-label="Password strength"
                aria-valuemin={0}
                aria-valuemax={3}
                aria-valuenow={passwordStrength}
              >
                <div
                  className={styles.meterFill}
                  style={{
                    width: `${(passwordStrength / 3) * 100}%`,
                    backgroundColor:
                      passwordStrength === 0 ? "transparent" : strengthColor,
                  }}
                />
              </div>
              <p role="status" className="mt-1.5 text-xs text-mute">
                {strengthHint}
              </p>
            </div>
            <button
              type="submit"
              disabled={busy || !isFirebaseConfigured}
              className={`${styles.lift} ${styles.rise} w-full rounded-full bg-gblue px-7 py-3 font-medium text-on-blue disabled:cursor-not-allowed disabled:opacity-60`}
              style={{ animationDelay: "300ms" }}
            >
              {busy ? "Creating account…" : "Create account"}
            </button>
          </form>}
          {!verificationPending && <div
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
              onClick={registerWithGoogle}
              disabled={busy || !isFirebaseConfigured}
              className={`${styles.lift} w-full rounded-full border border-line bg-card px-7 py-3 font-medium text-ink disabled:cursor-not-allowed disabled:opacity-60`}
            >
              Continue with Google
            </button>
          </div>}
          {!isFirebaseConfigured && (
            <p role="status" className="mt-3 text-sm text-mute">
              Account creation is temporarily unavailable. Please contact the
              chapter team.
            </p>
          )}
          <p role="alert" className="mt-3 min-h-6 text-sm text-gred">
            {error}
          </p>
          <p className="mt-2 text-sm text-mute">
            Already have an account?{" "}
            <Link
              href={`/login?next=${encodeURIComponent(nextPath)}`}
              className="font-medium text-gblue hover:underline"
            >
              Log in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
