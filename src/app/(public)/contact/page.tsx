import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, AtSign, MapPin, UsersRound } from "lucide-react";
import Brackets from "@/components/Brackets";
import { contactEmail, contactTopics } from "@/lib/data";
import ContactForm from "./_components/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact GDG on Campus DBUU with questions about joining, events, certificates or partnerships.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-14 pt-8 sm:px-8 sm:pb-20 sm:pt-12">
      <header className="relative overflow-hidden rounded-[2rem] bg-wash px-6 py-9 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
        <div className="relative z-10 max-w-3xl">
          <div className="flex items-center gap-3 text-sm font-medium text-mute">
            <Brackets className="h-8 w-16" />
            <span>GDG on Campus DBUU</span>
          </div>
          <h1 className="mt-7 text-5xl font-semibold tracking-[-0.055em] sm:text-6xl lg:text-7xl">
            Let&apos;s build
            <br />
            <span className="text-gblue">something together.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-mute sm:text-lg">
            Have a question, an idea for an event, or want to join the
            community? Tell us a little about it and our team will get back to
            you.
          </p>
        </div>
      </header>

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(17rem,.75fr)] lg:gap-8">
        <section
          aria-labelledby="contact-form-title"
          className="min-w-0 rounded-[1.75rem] border border-line bg-card p-5 sm:p-8 lg:p-10"
        >
          <div className="mb-7 flex items-start justify-between gap-4 border-b border-line pb-6">
            <div>
              <p className="text-sm font-medium text-gblue">Get in touch</p>
              <h2
                id="contact-form-title"
                className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl"
              >
                Send us a message
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-mute">
                Choose a topic so we can route your message to the right people.
              </p>
            </div>
            <span className="hidden rounded-full bg-wash px-3 py-1.5 text-xs font-medium text-mute sm:inline-flex">
              Usually replies by email
            </span>
          </div>
          <ContactForm topics={contactTopics} />
        </section>

        <aside
          aria-label="Other ways to reach us"
          className="space-y-4 lg:sticky lg:top-6"
        >
          <section className="rounded-[1.75rem] bg-ink p-6 text-paper sm:p-7">
            <p className="text-sm font-medium text-paper/65">Prefer email?</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              We&apos;re all ears.
            </h2>
            <p className="mt-2 text-sm leading-6 text-paper/70">
              Reach the chapter directly and we&apos;ll point you in the right
              direction.
            </p>
            <a
              href={`mailto:${contactEmail}`}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-paper px-4 py-2.5 text-sm font-semibold text-ink transition hover:opacity-90"
            >
              <AtSign aria-hidden="true" className="size-4" />
              {contactEmail}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </section>

          <section className="rounded-[1.75rem] border border-line bg-card p-6 sm:p-7">
            <div className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gred/10 text-gred">
                <MapPin aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 className="font-semibold">Find us on campus</h2>
                <p className="mt-1 text-sm leading-6 text-mute">
                  Dev Bhoomi Uttarakhand University, Dehradun
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-[1.75rem] border border-line bg-card p-6 sm:p-7">
            <div className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-ggreen/10 text-ggreen">
                <UsersRound aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 className="font-semibold">Get to know us</h2>
                <p className="mt-1 text-sm leading-6 text-mute">
                  Meet the people growing the developer community at DBUU.
                </p>
                <Link
                  href="/team"
                  className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gblue hover:underline"
                >
                  Meet the team{" "}
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            </div>
          </section>

          <p className="px-1 text-sm leading-6 text-mute">
            Looking for event, membership or certificate info? Visit our{" "}
            <Link
              href="/faq"
              className="font-medium text-gblue underline underline-offset-2"
            >
              frequently asked questions
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}
