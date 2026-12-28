"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { contactInquiryForms, contactTopics } from "@/lib/data";

type ContactTopic = keyof typeof contactInquiryForms;
type ContactField =
  (typeof contactInquiryForms)[ContactTopic]["fields"][number];
type FormState = "idle" | "sending" | "sent" | "error";

const controlClass =
  "contact-control mt-1.5 w-full rounded-xl border border-line bg-paper px-4 py-3 text-ink";
const studyFieldNames = new Set(["college", "studyYear", "department", "profile"]);
const interestFieldNames = new Set([
  "interests",
  "contribution",
  "activeParticipation",
]);

function validationMessage(
  field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
) {
  if (field.validity.valueMissing) return "This field is required.";
  if (field.validity.typeMismatch) {
    if (field instanceof HTMLInputElement && field.type === "email")
      return "Enter a valid email address.";
    if (field instanceof HTMLInputElement && field.type === "url")
      return "Enter a valid web address.";
  }
  if (field.validity.patternMismatch)
    return field.title || "Enter a valid value.";
  if (field.validity.tooShort) {
    const minLength = "minLength" in field ? field.minLength : 0;
    return `Enter at least ${minLength} characters.`;
  }
  if (field.validity.tooLong) {
    const maxLength = "maxLength" in field ? field.maxLength : 0;
    return `Enter no more than ${maxLength} characters.`;
  }
  return "Check this field and try again.";
}

export default function ContactForm({
  topics = contactTopics,
}: {
  topics?: readonly ContactTopic[];
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [topic, setTopic] = useState<ContactTopic>(topics[0] ?? "Joining");
  const [step, setStep] = useState(0);
  const [state, setState] = useState<FormState>("idle");
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const inquiry = contactInquiryForms[topic];
  const isJoining = topic === "Joining";
  const stepLabels = isJoining
    ? ["About you", "Your studies", "Your interests", "Your message"]
    : ["About you", "Inquiry details", "Your message"];
  const studyFields = inquiry.fields.filter((field) =>
    studyFieldNames.has(field.name),
  );
  const interestFields = inquiry.fields.filter((field) =>
    interestFieldNames.has(field.name),
  );

  function goToStep(nextStep: number) {
    setStep(nextStep);
    setMessage("");
    setState("idle");
    requestAnimationFrame(() => {
      formRef.current
        ?.querySelector<HTMLElement>(`[data-step="${nextStep}"] legend`)
        ?.focus();
    });
  }

  function validateStep(stepToValidate: number) {
    const panel = formRef.current?.querySelector<HTMLElement>(
      `[data-step="${stepToValidate}"]`,
    );
    const invalidFields = panel?.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >("input:invalid, select:invalid, textarea:invalid");
    if (invalidFields?.length) {
      const nextErrors: Record<string, string> = {};
      for (const field of invalidFields) {
        if (field.name) nextErrors[field.name] = validationMessage(field);
        field.setAttribute("aria-invalid", "true");
      }
      setFieldErrors((current) => ({ ...current, ...nextErrors }));
      invalidFields[0].focus();
      return false;
    }
    return true;
  }

  function renderFieldError(name: string) {
    const error = fieldErrors[name];
    return (
      <span
        id={`contact-error-${name}`}
        role={error ? "alert" : undefined}
        className="block h-5 truncate text-xs leading-5 text-gred"
      >
        {error || " "}
      </span>
    );
  }

  function renderFields(fields: readonly ContactField[]) {
    return fields.map((field) => {
      const id = `contact-${topic.toLowerCase()}-${field.name}`;
      if (field.kind === "checkboxes") {
        return (
          <div key={field.name}>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">{field.label}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {field.options.map((option) => (
                  <label
                    key={option}
                    className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink has-[:checked]:border-gblue has-[:checked]:bg-gblue/5"
                  >
                    <input
                      type="checkbox"
                      name={field.name}
                      value={option}
                      aria-describedby={`contact-error-${field.name}`}
                      aria-invalid={Boolean(fieldErrors[field.name])}
                      className="size-4 accent-gblue"
                    />
                    {option}
                  </label>
                ))}
              </div>
            </fieldset>
            {renderFieldError(field.name)}
          </div>
        );
      }

      if (field.kind === "select") {
        return (
          <div key={field.name}>
            <label htmlFor={id} className="block text-sm font-medium">
              {field.label}
              <select
                id={id}
                name={field.name}
                required={field.required}
                defaultValue=""
                aria-describedby={`contact-error-${field.name}`}
                aria-invalid={Boolean(fieldErrors[field.name])}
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
            {renderFieldError(field.name)}
          </div>
        );
      }

      if (field.kind === "textarea") {
        return (
          <div key={field.name}>
            <label htmlFor={id} className="block text-sm font-medium">
              {field.label}
              <textarea
                id={id}
                name={field.name}
                required={field.required}
                maxLength={1000}
                rows={3}
                aria-describedby={`contact-error-${field.name}`}
                aria-invalid={Boolean(fieldErrors[field.name])}
                className={`${controlClass} resize-y`}
              />
            </label>
            {renderFieldError(field.name)}
          </div>
        );
      }

      if (field.kind === "file") {
        return (
          <div key={field.name}>
            <label htmlFor={id} className="block text-sm font-medium">
              {field.label}
              <input
                id={id}
                name={field.name}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                aria-describedby={`contact-error-${field.name}`}
                aria-invalid={Boolean(fieldErrors[field.name])}
                className={`${controlClass} file:mr-3 file:rounded-full file:border-0 file:bg-gblue/10 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-gblue`}
              />
              <span className="mt-1 block text-xs font-normal text-mute">
                PDF or image, up to 5 MB.
              </span>
            </label>
            {renderFieldError(field.name)}
          </div>
        );
      }

      return (
        <div key={field.name}>
          <label htmlFor={id} className="block text-sm font-medium">
            {field.label}
            <input
              id={id}
              name={field.name}
              type={field.kind}
              required={field.required}
              maxLength={field.kind === "date" ? undefined : 320}
              aria-describedby={`contact-error-${field.name}`}
              aria-invalid={Boolean(fieldErrors[field.name])}
              className={controlClass}
            />
          </label>
          {renderFieldError(field.name)}
        </div>
      );
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateStep(step)) return;
    if (step < stepLabels.length - 1) {
      goToStep(step + 1);
      return;
    }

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
      setStep(0);
    } catch (cause) {
      setState("error");
      setMessage(
        cause instanceof Error
          ? cause.message
          : "Could not send your message. Please try again.",
      );
    }
  }

  const panelClass = "space-y-5";
  const stepHeadingClass =
    "mb-5 block text-xl font-semibold tracking-tight sm:text-2xl";

  function renderMessage() {
    return (
      <>
        <div>
          <label className="block text-sm font-medium" htmlFor="contact-message">
            {inquiry.messageLabel}
            <textarea
              id="contact-message"
              name="message"
              required
              minLength={10}
              maxLength={1000}
              rows={5}
              aria-describedby="contact-error-message"
              aria-invalid={Boolean(fieldErrors.message)}
              className={`${controlClass} resize-y`}
            />
          </label>
          {renderFieldError("message")}
        </div>
        {"note" in inquiry && inquiry.note && (
          <p className="rounded-xl border border-gyellow/40 bg-gyellow/10 p-3 text-sm leading-relaxed text-ink">
            {inquiry.note}
          </p>
        )}
        <div>
          <label className="flex items-start gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              name="consent"
              value="yes"
              required
              aria-describedby="contact-error-consent"
              aria-invalid={Boolean(fieldErrors.consent)}
              className="mt-0.5 size-4 shrink-0 accent-gblue"
            />
            <span>
              I agree to the collection and use of my information to respond to
              this inquiry, as described in the{" "}
              <Link
                href="/contact/privacy"
                target="_blank"
                className="font-medium text-gblue underline underline-offset-2"
              >
                Contact privacy notice
              </Link>
              .
            </span>
          </label>
          {renderFieldError("consent")}
        </div>
      </>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      onInput={(event) => {
        const target = event.target;
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLSelectElement ||
          target instanceof HTMLTextAreaElement
        ) {
          if (target.validity.valid) {
            target.removeAttribute("aria-invalid");
            setFieldErrors((current) => {
              if (!current[target.name]) return current;
              const next = { ...current };
              delete next[target.name];
              return next;
            });
          }
        }
        if (state === "error") setMessage("");
      }}
      noValidate
      encType="multipart/form-data"
      className="space-y-6"
    >
      <div role="group" aria-label={`Step ${step + 1} of ${stepLabels.length}`}>
        <div className="mb-2 flex items-center justify-between gap-3 text-xs font-medium text-mute">
          <span>Step {step + 1} of {stepLabels.length}</span>
          <span>{stepLabels[step]}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-wash">
          <div
            className="h-full rounded-full bg-gblue transition-[width] duration-300"
            style={{ width: `${((step + 1) / stepLabels.length) * 100}%` }}
          />
        </div>
        <ol className="mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${stepLabels.length}, minmax(0, 1fr))` }}>
          {stepLabels.map((label, index) => (
            <li key={label} className="min-w-0">
              <span
                aria-current={index === step ? "step" : undefined}
                className={`flex min-h-9 items-center gap-1.5 text-[11px] leading-tight sm:gap-2 sm:text-xs ${index === step ? "font-semibold text-ink" : index < step ? "text-gblue" : "text-mute"}`}
              >
                <span className={`grid size-6 shrink-0 place-items-center rounded-full border text-[10px] ${index === step ? "border-gblue bg-gblue text-on-blue" : index < step ? "border-gblue/30 bg-gblue/10 text-gblue" : "border-line bg-paper text-mute"}`}>
                  {index < step ? <Check aria-hidden="true" className="size-3.5" /> : index + 1}
                </span>
                <span className="hidden truncate sm:inline">{label}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <fieldset data-step="0" hidden={step !== 0} className={panelClass}>
        <legend tabIndex={-1} className={stepHeadingClass}>About you</legend>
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
                  aria-describedby="contact-error-topic"
                  onChange={() => {
                    setTopic(item);
                    setStep(0);
                    setState("idle");
                    setMessage("");
                    setFieldErrors({});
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
          {renderFieldError("topic")}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium" htmlFor="contact-name">
              {inquiry.nameLabel}
              <input id="contact-name" name="name" autoComplete="name" required minLength={2} maxLength={80} aria-describedby="contact-error-name" aria-invalid={Boolean(fieldErrors.name)} className={controlClass} />
            </label>
            {renderFieldError("name")}
          </div>
          <div>
            <label className="block text-sm font-medium" htmlFor="contact-email">
              {inquiry.emailLabel}
              <input id="contact-email" name="email" type="email" autoComplete="email" required maxLength={320} aria-describedby="contact-error-email" aria-invalid={Boolean(fieldErrors.email)} className={controlClass} />
            </label>
            {renderFieldError("email")}
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium" htmlFor="contact-phone">
            {inquiry.phoneLabel}
            <input id="contact-phone" name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={30} pattern="[+()0-9.\s-]{7,30}" title="Enter a valid phone number." aria-describedby="contact-error-phone" aria-invalid={Boolean(fieldErrors.phone)} className={controlClass} />
          </label>
          {renderFieldError("phone")}
        </div>
      </fieldset>

      {isJoining ? (
        <>
          <fieldset data-step="1" hidden={step !== 1} className={panelClass}>
            <legend tabIndex={-1} className={stepHeadingClass}>Your studies</legend>
            {renderFields(studyFields)}
          </fieldset>
          <fieldset data-step="2" hidden={step !== 2} className={panelClass}>
            <legend tabIndex={-1} className={stepHeadingClass}>Your interests</legend>
            {renderFields(interestFields)}
          </fieldset>
          <fieldset data-step="3" hidden={step !== 3} className={panelClass}>
            <legend tabIndex={-1} className={stepHeadingClass}>Your message</legend>
            {renderMessage()}
          </fieldset>
        </>
      ) : (
        <>
          <fieldset data-step="1" hidden={step !== 1} className={panelClass}>
            <legend tabIndex={-1} className={stepHeadingClass}>Inquiry details</legend>
            {renderFields(inquiry.fields)}
          </fieldset>
          <fieldset data-step="2" hidden={step !== 2} className={panelClass}>
            <legend tabIndex={-1} className={stepHeadingClass}>Your message</legend>
            {renderMessage()}
          </fieldset>
        </>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => goToStep(Math.max(0, step - 1))}
          disabled={step === 0 || state === "sending"}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-5 text-sm font-medium text-ink transition hover:bg-wash disabled:cursor-not-allowed disabled:opacity-40 sm:justify-self-start"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back
        </button>
        {step < stepLabels.length - 1 ? (
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-gblue px-6 text-sm font-semibold text-on-blue transition-colors hover:bg-gblue/90"
          >
            Continue
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={state === "sending"}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-gblue px-6 text-sm font-semibold text-on-blue transition-colors hover:bg-gblue/90 disabled:cursor-wait disabled:opacity-60"
          >
            {state === "sending" ? "Sending…" : "Send message"}
            {state !== "sending" && <ArrowRight aria-hidden="true" className="size-4" />}
          </button>
        )}
      </div>

      <div
        className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden"
        aria-hidden="true"
      >
        <label htmlFor="contact-website-confirm">Leave this field empty</label>
        <input id="contact-website-confirm" name="websiteConfirm" tabIndex={-1} autoComplete="off" />
      </div>

      <p
        role={message ? (state === "error" ? "alert" : "status") : undefined}
        aria-live="polite"
        aria-atomic="true"
        className={`min-h-11 rounded-xl px-3 py-2 text-sm ${message ? state === "error" ? "border border-gred/30 bg-gred/10 text-gred" : "border border-ggreen/30 bg-ggreen/10 text-ggreen" : "border border-transparent"}`}
      >
        {message}
      </p>
    </form>
  );

}
