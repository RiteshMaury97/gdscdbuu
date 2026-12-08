"use client";

import { useState, type FormEvent } from "react";
import { LockKeyhole } from "lucide-react";

type FormState = "idle" | "loading" | "done" | "error";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<FormState>("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("loading");
    setMessage("");
    const data = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? "")
            .trim()
            .toLowerCase(),
          website: data.get("website"),
        }),
      });
      const result = (await response.json()) as {
        message?: string;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(
          result.error ?? "Could not subscribe. Try again later.",
        );
      }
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
    <section
      aria-labelledby="newsletter-signup-title"
      className="overflow-hidden rounded-3xl border border-line bg-card lg:sticky lg:top-6"
    >
      <div className="grid h-1.5 grid-cols-4" aria-hidden="true">
        <span className="bg-gblue" />
        <span className="bg-gred" />
        <span className="bg-gyellow" />
        <span className="bg-ggreen" />
      </div>
      <form onSubmit={onSubmit} className="p-6 sm:p-8">
        <h2
          id="newsletter-signup-title"
          className="text-2xl font-semibold text-ink sm:text-3xl"
        >
          Join the list
        </h2>
        <p className="mt-2 text-lg leading-relaxed text-mute">
          Free, one email a month, unsubscribe anytime.
        </p>

        <label
          htmlFor="newsletter-email"
          className="mt-7 block text-base font-semibold text-ink"
        >
          Email address
        </label>
        <input
          id="newsletter-email"
          name="email"
          type="email"
          required
          maxLength={320}
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@dbuu.ac.in"
          aria-describedby="newsletter-message"
          className="mt-2 w-full rounded-xl border border-line bg-paper px-4 py-3.5 text-ink outline-none placeholder:text-mute/70 focus-visible:border-gblue focus-visible:ring-2 focus-visible:ring-gblue/20"
        />

        <div
          className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden"
          aria-hidden="true"
        >
          <label htmlFor="newsletter-website">Leave this field empty</label>
          <input
            id="newsletter-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <button
          type="submit"
          disabled={state === "loading"}
          className="mt-6 w-full rounded-full bg-gblue px-6 py-3.5 text-base font-semibold text-on-blue transition-colors hover:bg-gblue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue disabled:cursor-wait disabled:opacity-60"
        >
          {state === "loading" ? "Subscribing…" : "Subscribe"}
        </button>

        <p
          id="newsletter-message"
          role={message ? (state === "error" ? "alert" : "status") : undefined}
          className={`mt-4 min-h-6 text-sm leading-relaxed ${state === "error" ? "text-gred" : state === "done" ? "text-ggreen" : "text-mute"}`}
        >
          {message ? (
            message
          ) : (
            <span className="flex items-start gap-2">
              <LockKeyhole
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              We&apos;ll send a confirmation link first. Please subscribe only
              with your own address.
            </span>
          )}
        </p>
        {state === "done" && (
          <button
            type="button"
            onClick={() => {
              setState("idle");
              setMessage("");
            }}
            className="mt-2 rounded-full border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-wash"
          >
            Subscribe another address
          </button>
        )}
      </form>
    </section>
  );
}
