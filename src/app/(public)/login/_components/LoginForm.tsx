"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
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
        Use your Google account to access your member profile and resources.
      </p>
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
