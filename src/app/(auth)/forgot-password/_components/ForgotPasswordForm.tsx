"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import Brackets from "@/components/Brackets";
import styles from "@/components/AuthFormMotion.module.css";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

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
      setSent(true);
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
            <p className="text-sm font-medium text-gblue">Account recovery</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              Reset your password
            </h1>
            <p className="mt-2 text-sm text-mute sm:text-base">
              Enter your account email and we’ll send a link to set a new
              password.
            </p>
          </div>
          {sent ? (
            <section className={`${styles.success} mt-8`} role="status">
              <svg
                className={`${styles.successMark} mx-auto`}
                viewBox="0 0 52 52"
                aria-hidden="true"
              >
                <circle cx="26" cy="26" r="24" />
                <path pathLength={1} d="M15 27l8 8 15-17" />
              </svg>
              <h2 className="mt-4 text-xl font-semibold">Check your email</h2>
              <p className="mt-2 break-words text-sm text-mute">
                {message} Check your spam folder too.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setMessage("");
                  setEmail("");
                }}
                className={`${styles.lift} mt-6 min-h-11 w-full rounded-full border border-line bg-card px-5 py-3 text-sm font-medium hover:bg-wash`}
              >
                Use a different email
              </button>
            </section>
          ) : (
            <form onSubmit={submit} className="mt-7 space-y-4 text-left">
              <div className={styles.rise} style={{ animationDelay: "120ms" }}>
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
              </div>
              <button
                type="submit"
                disabled={busy}
                className={`${styles.lift} ${styles.rise} w-full rounded-full bg-gblue px-7 py-3 font-medium text-on-blue disabled:cursor-not-allowed disabled:opacity-60`}
                style={{ animationDelay: "180ms" }}
              >
                {busy ? "Sending link…" : "Send reset link"}
              </button>
            </form>
          )}
          <p role="alert" className="mt-3 min-h-6 text-sm text-gred">
            {error}
          </p>
          <p className="mt-5 text-center text-sm text-mute">
            Remembered your password?{" "}
            <Link
              href="/login"
              className="font-medium text-gblue hover:underline"
            >
              Back to log in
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
