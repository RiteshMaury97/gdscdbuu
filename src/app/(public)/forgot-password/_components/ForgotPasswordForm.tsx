"use client";

import Link from "next/link";
import { useState } from "react";
import Brackets from "@/components/Brackets";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = (await response.json()) as {
        message?: string;
        error?: string;
      };
      if (!response.ok)
        throw new Error(result.error || "Could not request a password reset.");
      setMessage(result.message || "Check your email for a reset link.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not request a password reset.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-md flex-col items-center justify-center px-5 py-12 text-center">
      <Brackets className="h-12" />
      <h1 className="mt-6 text-3xl font-semibold">Reset your password</h1>
      <p className="mt-2 text-mute">
        Enter the email address on your account. We’ll send you a secure link to
        set or reset your password.
      </p>
      <form onSubmit={submit} className="mt-7 w-full text-left">
        <label
          htmlFor="reset-email"
          className="mb-1.5 block text-sm font-medium"
        >
          Email
        </label>
        <input
          id="reset-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
        />
        <button
          disabled={busy}
          className="mt-4 w-full rounded-full bg-gblue px-7 py-3 font-medium text-on-blue hover:bg-gblue/90 disabled:opacity-60"
        >
          {busy ? "Sending link…" : "Send reset link"}
        </button>
      </form>
      <p role="status" className="mt-3 min-h-6 text-sm text-ggreen">
        {message}
      </p>
      <p role="alert" className="text-sm text-gred">
        {error}
      </p>
      {error.includes("create an account first") && (
        <Link
          href="/register"
          className="mt-2 text-sm font-medium text-gblue hover:underline"
        >
          Create an account
        </Link>
      )}
      <Link href="/login" className="mt-3 text-sm text-gblue hover:underline">
        Back to log in
      </Link>
    </div>
  );
}
