"use client";

import { useState, type FormEvent } from "react";

type FormState = "idle" | "sending" | "sent" | "error";

export default function ContactForm({ topics }: { topics: readonly string[] }) {
  const [topic, setTopic] = useState(topics[0] ?? "Joining");
  const [state, setState] = useState<FormState>("idle");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    setMessage("");
    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          topic,
          name: formData.get("name"),
          email: formData.get("email"),
          message: formData.get("message"),
          website: formData.get("website"),
        }),
      });
      const result = (await response.json()) as {
        message?: string;
        error?: string;
      };
      if (!response.ok)
        throw new Error(result.error || "Could not send your message.");
      setState("sent");
      setMessage(result.message || "Your message has been sent.");
      form.reset();
      setTopic(topics[0] ?? "Joining");
    } catch (cause) {
      setState("error");
      setMessage(
        cause instanceof Error
          ? cause.message
          : "Could not send your message. Please try again.",
      );
    }
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-5 rounded-3xl border border-line bg-card p-5 sm:p-7"
    >
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">
          What is it about?
        </legend>
        <div className="flex flex-wrap gap-2">
          {topics.map((item) => (
            <label key={item} className="cursor-pointer">
              <input
                type="radio"
                name="topic"
                value={item}
                checked={topic === item}
                onChange={() => setTopic(item)}
                className="peer sr-only"
              />
              <span className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm text-mute transition-colors peer-checked:border-gblue peer-checked:bg-gblue peer-checked:text-on-blue peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gblue">
                {item}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium" htmlFor="contact-name">
          Your name
          <input
            id="contact-name"
            name="name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            className="mt-1.5 w-full rounded-xl border border-line bg-paper px-4 py-3 text-ink"
          />
        </label>
        <label className="block text-sm font-medium" htmlFor="contact-email">
          Email
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={320}
            className="mt-1.5 w-full rounded-xl border border-line bg-paper px-4 py-3 text-ink"
          />
        </label>
      </div>

      <label className="block text-sm font-medium" htmlFor="contact-message">
        Message
        <textarea
          id="contact-message"
          name="message"
          required
          minLength={10}
          maxLength={1000}
          rows={6}
          className="mt-1.5 w-full resize-y rounded-xl border border-line bg-paper px-4 py-3 text-ink"
        />
      </label>

      <div
        className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden"
        aria-hidden="true"
      >
        <label htmlFor="contact-website">Leave this field empty</label>
        <input
          id="contact-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <button
        type="submit"
        disabled={state === "sending"}
        className="w-full rounded-full bg-gblue px-6 py-3.5 font-semibold text-on-blue transition-colors hover:bg-gblue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue disabled:cursor-wait disabled:opacity-60 sm:w-auto"
      >
        {state === "sending" ? "Sending…" : "Send message"}
      </button>

      <p
        role={message ? (state === "error" ? "alert" : "status") : undefined}
        className={`min-h-5 text-sm ${state === "error" ? "text-gred" : "text-mute"}`}
      >
        {message}
      </p>
    </form>
  );
}
