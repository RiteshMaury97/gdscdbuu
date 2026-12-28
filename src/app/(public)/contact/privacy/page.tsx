import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { contactEmail } from "@/lib/data";

export const metadata: Metadata = {
  title: "Contact form privacy notice",
  description:
    "How GDG on Campus DBUU uses information submitted through its contact form.",
};

const sections = [
  {
    title: "Information you provide",
    body: (
      <>
        <p>
          The form asks for your name, email address, phone number, inquiry
          topic, message, and the answers relevant to that topic. Depending on
          your inquiry, those answers may include study or organization details,
          profile links, event and certificate information, or areas where you
          would like to contribute.
        </p>
        <p>
          Certificate inquiries may include an optional supporting file. Please
          only attach information needed to explain your request.
        </p>
      </>
    ),
  },
  {
    title: "How we use it",
    body: (
      <p>
        Chapter organizers use the information to understand your inquiry,
        contact you, and coordinate a response. Contact form submissions are not
        used to subscribe you to the newsletter.
      </p>
    ),
  },
  {
    title: "Who receives it",
    body: (
      <p>
        When you send the form, its contents and any attached file are emailed
        to the chapter at{" "}
        <a
          href={`mailto:${contactEmail}`}
          className="font-medium text-gblue underline underline-offset-2"
        >
          {contactEmail}
        </a>
        . The email service processes the message to deliver it. Organizers who
        handle the chapter inbox can read it.
      </p>
    ),
  },
  {
    title: "Spam prevention and storage",
    body: (
      <>
        <p>
          The form uses a short-lived rate limit to reduce automated and abusive
          submissions. For this check, the service uses a one-way hash of the
          request identity and keeps rate-limit data for up to one hour. The
          form handler sends your submission by email; the message and any
          attachment may remain in the chapter inbox under its mailbox
          practices.
        </p>
        <p>
          Do not include passwords, payment details, or other sensitive
          information in your message or attachments.
        </p>
      </>
    ),
  },
  {
    title: "Your choices",
    body: (
      <p>
        You can choose not to submit the form. If you want to ask about or
        request a correction or deletion of information you sent, email{" "}
        <a
          href={`mailto:${contactEmail}`}
          className="font-medium text-gblue underline underline-offset-2"
        >
          {contactEmail}
        </a>
        . We will review the request against the information available in the
        chapter inbox and any limits of the email service.
      </p>
    ),
  },
];

export default function ContactPrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
      <Link
        href="/contact"
        className="inline-flex items-center gap-2 text-sm font-medium text-gblue hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to contact
      </Link>

      <header className="mt-8 rounded-[1.75rem] bg-wash p-6 sm:p-9">
        <p className="text-sm font-medium text-gblue">GDG on Campus DBUU</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Contact form privacy notice
        </h1>
        <p className="mt-3 max-w-2xl leading-7 text-mute">
          This notice explains how we use information you send through the
          contact form on this website.
        </p>
        <p className="mt-4 text-sm text-mute">
          Last updated: <time dateTime="2026-12-28">December 28, 2026</time>
        </p>
      </header>

      <div className="mt-6 divide-y divide-line rounded-[1.75rem] border border-line bg-card px-5 sm:px-8">
        {sections.map((section) => (
          <section key={section.title} className="py-6 first:pt-6 last:pb-6">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            <div className="mt-2 space-y-3 text-sm leading-7 text-mute">
              {section.body}
            </div>
          </section>
        ))}
      </div>

      <p className="mt-6 flex items-start gap-2 text-sm leading-6 text-mute">
        <Mail aria-hidden="true" className="mt-1 size-4 shrink-0 text-gblue" />
        Questions about this notice? Email{" "}
        <a
          href={`mailto:${contactEmail}`}
          className="font-medium text-gblue underline underline-offset-2"
        >
          {contactEmail}
        </a>
        .
      </p>
    </div>
  );
}
