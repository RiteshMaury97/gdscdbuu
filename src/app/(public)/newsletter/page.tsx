"use client";
import { useState } from "react";
import PageHead from "@/components/PageHead";

export default function Newsletter() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("loading");
    setMessage("");
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: data.get("email"),
          website: data.get("website"),
        }),
      });
      const result = (await response.json()) as {
        message?: string;
        error?: string;
      };
      if (!response.ok)
        throw new Error(
          result.error ?? "Could not subscribe. Try again later.",
        );
      setState("done");
      setMessage(result.message ?? "Check your inbox for a confirmation link.");
      setEmail("");
    } catch (error) {
      setState("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not subscribe. Try again later.",
      );
    }
  }
  return (
    <>
      <PageHead
        title="Newsletter"
        sub="One email a month: events, resources and opportunities."
      />
      <div className="mx-auto max-w-xl px-5 py-16">
        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-2xl border border-border bg-card p-6 sm:p-8"
        >
          <label htmlFor="email" className="block font-medium">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            maxLength={320}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@dbuu.ac.in"
            className="w-full rounded-xl border border-border px-4 py-3"
          />
          <div
            className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden"
            aria-hidden="true"
          >
            <label htmlFor="website">Leave this field empty</label>
            <input
              id="website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>
          <p className="text-sm text-mute">
            We’ll send a confirmation link before adding you. You can
            unsubscribe at any time. Please subscribe only with your own
            address.
          </p>
          <button
            disabled={state === "loading"}
            className="rounded-full bg-gblue px-7 py-3 font-medium text-on-blue hover:bg-gblue/90 disabled:opacity-60"
          >
            {state === "loading" ? "Submitting…" : "Subscribe"}
          </button>
          {message && (
            <p
              role={state === "error" ? "alert" : "status"}
              className={`min-h-6 text-sm ${state === "error" ? "text-gred" : "text-ggreen"}`}
            >
              {message}
            </p>
          )}
        </form>
      </div>
    </>
  );
}
