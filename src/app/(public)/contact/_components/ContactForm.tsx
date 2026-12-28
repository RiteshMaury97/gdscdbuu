"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { contactInquiryForms, contactTopics } from "@/lib/data";

type ContactTopic = keyof typeof contactInquiryForms;
type FormState = "idle" | "sending" | "sent" | "error";

const controlClass =
  "contact-control mt-1.5 w-full rounded-xl border border-line bg-paper px-4 py-3 text-ink";

export default function ContactForm({
  topics = contactTopics,
}: {
  topics?: readonly ContactTopic[];
}) {
  const [topic, setTopic] = useState<ContactTopic>(topics[0] ?? "Joining");
  const [state, setState] = useState<FormState>("idle");
  const [message, setMessage] = useState("");
  const inquiry = contactInquiryForms[topic];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    setMessage("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("topic", topic);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        body: formData,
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
      encType="multipart/form-data"
      className="space-y-5 rounded-3xl border border-line bg-card p-5 sm:p-7"
    >
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">What is it about?</legend>
        <div className="flex flex-wrap gap-2">
          {topics.map((item) => (
            <label key={item} className="cursor-pointer">
              <input
                type="radio"
                name="topic"
                value={item}
                required
                checked={topic === item}
                onChange={() => {
                  setTopic(item);
                  setState("idle");
                  setMessage("");
                }}
                className="peer sr-only"
              />
              <span className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm text-mute transition-colors peer-checked:border-gblue peer-checked:bg-gblue peer-checked:text-on-blue peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gblue">
                {item}
              </span>
            </label>
          ))}
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mute">
          {inquiry.description}
        </p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium" htmlFor="contact-name">
          {inquiry.nameLabel}
          <input
            id="contact-name"
            name="name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            className={controlClass}
          />
        </label>
        <label className="block text-sm font-medium" htmlFor="contact-email">
          {inquiry.emailLabel}
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={320}
            className={controlClass}
          />
        </label>
      </div>

      <label className="block text-sm font-medium" htmlFor="contact-phone">
        {inquiry.phoneLabel}
        <input
          id="contact-phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          required
          minLength={7}
          maxLength={30}
          pattern="[+()0-9.\s-]{7,30}"
          title="Enter a valid phone number."
          className={controlClass}
        />
      </label>

      {inquiry.fields.map((field) => {
        const id = `contact-${topic.toLowerCase()}-${field.name}`;
        if (field.kind === "checkboxes") {
          return (
            <fieldset key={field.name} className="space-y-2">
              <legend className="text-sm font-medium">{field.label}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {field.options.map((option) => (
                  <label
                    key={option}
                    className="flex min-h-10 items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink has-[:checked]:border-gblue has-[:checked]:bg-gblue/5"
                  >
                    <input
                      type="checkbox"
                      name={field.name}
                      value={option}
                      className="size-4 accent-gblue"
                    />
                    {option}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        }

        if (field.kind === "select") {
          return (
            <label
              key={field.name}
              htmlFor={id}
              className="block text-sm font-medium"
            >
              {field.label}
              <select
                id={id}
                name={field.name}
                required={field.required}
                defaultValue=""
                className={controlClass}
              >
                <option value="" disabled>
                  Choose an option
                </option>
                {field.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          );
        }

        if (field.kind === "textarea") {
          return (
            <label
              key={field.name}
              htmlFor={id}
              className="block text-sm font-medium"
            >
              {field.label}
              <textarea
                id={id}
                name={field.name}
                required={field.required}
                maxLength={1000}
                rows={3}
                className={`${controlClass} resize-y`}
              />
            </label>
          );
        }

        if (field.kind === "file") {
          return (
            <label
              key={field.name}
              htmlFor={id}
              className="block text-sm font-medium"
            >
              {field.label}
              <input
                id={id}
                name={field.name}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                className={`${controlClass} file:mr-3 file:rounded-full file:border-0 file:bg-gblue/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-gblue`}
              />
              <span className="mt-1 block text-xs font-normal text-mute">
                PDF or image, up to 5 MB.
              </span>
            </label>
          );
        }

        return (
          <label
            key={field.name}
            htmlFor={id}
            className="block text-sm font-medium"
          >
            {field.label}
            <input
              id={id}
              name={field.name}
              type={field.kind}
              required={field.required}
              maxLength={field.kind === "date" ? undefined : 320}
              className={controlClass}
            />
          </label>
        );
      })}

      <label className="block text-sm font-medium" htmlFor="contact-message">
        {inquiry.messageLabel}
        <textarea
          id="contact-message"
          name="message"
          required
          minLength={10}
          maxLength={1000}
          rows={5}
          className={`${controlClass} resize-y`}
        />
      </label>

      {"note" in inquiry && inquiry.note && (
        <p className="rounded-xl border border-gyellow/40 bg-gyellow/10 p-3 text-sm leading-relaxed text-ink">
          {inquiry.note}
        </p>
      )}

      <label className="flex items-start gap-2.5 text-sm text-ink">
        <input
          type="checkbox"
          name="consent"
          value="yes"
          required
          className="mt-0.5 size-4 shrink-0 accent-gblue"
        />
        <span>
          I agree to the collection and use of my information to respond to this
          inquiry, as described in the{" "}
          <Link
            href="/team/privacy-policy"
            target="_blank"
            className="font-medium text-gblue underline underline-offset-2"
          >
            Privacy Policy
          </Link>
          .
        </span>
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
        aria-live="polite"
        aria-atomic="true"
        className={`flex h-14 items-center overflow-hidden rounded-xl px-3 text-sm ${message ? state === "error" ? "border border-gred/30 bg-gred/10 text-gred" : "border border-ggreen/30 bg-ggreen/10 text-ggreen" : "border border-transparent"}`}
      >
        <span className="line-clamp-2">{message}</span>
      </p>
    </form>
  );
}
