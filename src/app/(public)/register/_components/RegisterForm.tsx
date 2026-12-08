"use client";

import Link from "next/link";
import { useState } from "react";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db, isFirebaseConfigured } from "@/lib/firebase";
import Brackets from "@/components/Brackets";

export default function RegisterForm({ nextPath }: { nextPath: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
      await setDoc(doc(db, "users", credential.user.uid), {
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
        role: "member",
        newsletter: false,
        eventsAttended: [],
        certificates: [],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const token = await credential.user.getIdToken();
      const response = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "same-origin",
        headers: { authorization: `Bearer ${token}` },
      });
      if (!response.ok)
        throw new Error(
          "Your account was created, but we could not start your session. Please log in.",
        );
      window.location.replace(nextPath);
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
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 py-12 text-center">
      <Brackets className="h-12" />
      <h1 className="mt-6 text-3xl font-semibold">Create your account</h1>
      <p className="mt-2 text-mute">Join the GDG on Campus DBUU community.</p>
      <form onSubmit={register} className="mt-7 w-full space-y-4 text-left">
        <div>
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
        <div>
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
        <div>
          <label
            htmlFor="register-password"
            className="mb-1.5 block text-sm font-medium"
          >
            Password
          </label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
          />
          <p className="mt-1 text-xs text-mute">Use at least 6 characters.</p>
        </div>
        <button
          disabled={busy || !isFirebaseConfigured}
          className="w-full rounded-full bg-gblue px-7 py-3 font-medium text-on-blue hover:bg-gblue/90 disabled:opacity-60"
        >
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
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
  );
}
