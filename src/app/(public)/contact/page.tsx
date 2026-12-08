import type { Metadata } from "next";
import Link from "next/link";
import { AtSign, MapPin, UsersRound } from "lucide-react";
import { contactEmail, contactTopics } from "@/lib/data";
import ContactForm from "./_components/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact GDG on Campus DBUU with questions about joining, events, certificates or partnerships.",
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6 sm:py-14">
      <header className="max-w-3xl">
        <p className="text-sm font-medium text-gblue">GDG on Campus DBUU</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
          Talk to us.
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-mute">
          Questions about joining, speaking at an event or partnering with the
          chapter? Send us a message and the team will follow up.
        </p>
      </header>

      <div className="mt-9 grid items-start gap-6 lg:grid-cols-[1.15fr_.85fr] lg:gap-8">
        <ContactForm topics={contactTopics} />

        <aside className="space-y-4" aria-label="Contact details">
          <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
            <div className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gblue/10 text-gblue">
                <AtSign aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 className="font-semibold">Email</h2>
                <a
                  href={`mailto:${contactEmail}`}
                  className="mt-1 inline-block text-sm text-gblue hover:underline"
                >
                  {contactEmail}
                </a>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
            <div className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gred/10 text-gred">
                <MapPin aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 className="font-semibold">Campus</h2>
                <p className="mt-1 text-sm leading-relaxed text-mute">
                  Dev Bhoomi Uttarakhand University, Dehradun
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
            <div className="flex gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ggreen/10 text-ggreen">
                <UsersRound aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 className="font-semibold">Meet the chapter</h2>
                <p className="mt-1 text-sm leading-relaxed text-mute">
                  Learn about the people who organize our events and community.
                </p>
                <Link
                  href="/team"
                  className="mt-2 inline-block text-sm font-medium text-gblue hover:underline"
                >
                  Meet the team
                </Link>
              </div>
            </div>
          </section>

          <p className="rounded-2xl bg-wash p-5 text-sm leading-relaxed text-mute">
            You can also find answers about events, membership and certificates
            on our <Link href="/faq" className="text-gblue hover:underline">FAQ page</Link>.
          </p>
        </aside>
      </div>
    </div>
  );
}
