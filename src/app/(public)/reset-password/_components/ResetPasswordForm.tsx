"use client";

import Link from "next/link";
import { useState } from "react";
import Brackets from "@/components/Brackets";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/password-reset/complete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const result = (await response.json()) as {
        message?: string;
        error?: string;
      };
      if (!response.ok)
        throw new Error(result.error || "Could not update your password.");
      setMessage(result.message || "Password updated.");
      setPassword("");
      setConfirm("");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not update your password.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-md flex-col items-center justify-center px-5 py-12 text-center">
      <Brackets className="h-12" />
      <h1 className="mt-6 text-3xl font-semibold">Choose a new password</h1>
      <p className="mt-2 text-mute">
        Use at least 6 characters for your new password.
      </p>
      {!token ? (
        <p role="alert" className="mt-6 text-gred">
          This reset link is missing. Request a new one to continue.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-7 w-full space-y-4 text-left">
          <div>
            <label
              htmlFor="new-password"
              className="mb-1.5 block text-sm font-medium"
            >
              New password
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={6}
              maxLength={128}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
            />
          </div>
          <div>
            <label
              htmlFor="confirm-password"
              className="mb-1.5 block text-sm font-medium"
            >
              Confirm new password
            </label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={6}
              maxLength={128}
              required
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
            />
          </div>
          <button
            disabled={busy || Boolean(message)}
            className="w-full rounded-full bg-gblue px-7 py-3 font-medium text-on-blue hover:bg-gblue/90 disabled:opacity-60"
          >
            {busy ? "Updating password…" : "Update password"}
          </button>
        </form>
      )}
      <p role="status" className="mt-3 min-h-6 text-sm text-ggreen">
        {message}
      </p>
      <p role="alert" className="text-sm text-gred">
        {error}
      </p>
      <div className="mt-3 flex gap-4 text-sm">
        <Link href="/login" className="text-gblue hover:underline">
          Log in
        </Link>
        <Link href="/forgot-password" className="text-gblue hover:underline">
          Request another link
        </Link>
      </div>
    </div>
  );
}
