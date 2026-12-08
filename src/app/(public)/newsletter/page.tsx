import type { Metadata } from "next";
import { BookOpen, CalendarDays, Rocket, UsersRound } from "lucide-react";
import NewsletterForm from "./_components/NewsletterForm";

export const metadata: Metadata = {
  title: "Newsletter",
  description:
    "One email a month: events, resources and opportunities from GDG on Campus DBUU.",
};

const items = [
  {
    title: "Upcoming events",
    description:
      "Workshops, study jams and hackathons, with dates and how to register.",
    icon: CalendarDays,
    color: "blue",
  },
  {
    title: "Learning resources",
    description: "Handpicked tutorials, roadmaps and recordings.",
    icon: BookOpen,
    color: "red",
  },
  {
    title: "Opportunities",
    description:
      "Programs, internships and contests from Google and our community.",
    icon: Rocket,
    color: "green",
  },
  {
    title: "Member spotlights",
    description: "Projects and wins from students on campus.",
    icon: UsersRound,
    color: "yellow",
  },
] as const;

const iconColors = {
  blue: "bg-gblue/10 text-gblue",
  red: "bg-gred/10 text-gred",
  green: "bg-ggreen/10 text-ggreen",
  yellow: "bg-gyellow/15 text-ink",
} as const;

export default function NewsletterPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-6 sm:py-12">
      <header className="rounded-3xl border border-line bg-card px-6 py-10 sm:px-10 sm:py-12">
        <span className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm text-mute">
          <span className="size-2 rounded-full bg-ggreen" aria-hidden="true" />
          Monthly newsletter
        </span>
        <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl lg:text-6xl">
          One email a month.
          <br className="hidden sm:block" /> Everything worth knowing.
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-mute sm:text-xl">
          Events, learning resources and opportunities from GDG on Campus DBUU,
          in one short read.
        </p>
      </header>

      <div className="grid items-start gap-8 py-8 sm:py-10 lg:grid-cols-2 lg:gap-9">
        <section aria-labelledby="newsletter-contents" className="min-w-0">
          <h2
            id="newsletter-contents"
            className="border-b border-line pb-3 text-base font-medium text-mute"
          >
            What&apos;s in each issue
          </h2>
          <ul>
            {items.map(({ title, description, icon: Icon, color }) => (
              <li
                key={title}
                className="flex gap-4 border-b border-line py-5 last:border-b-0"
              >
                <span
                  className={`grid size-14 shrink-0 place-items-center rounded-2xl ${iconColors[color]}`}
                  aria-hidden="true"
                >
                  <Icon className="size-6" strokeWidth={1.8} />
                </span>
                <div className="min-w-0 pt-0.5">
                  <h3 className="text-lg font-semibold text-ink">{title}</h3>
                  <p className="mt-1 max-w-lg leading-relaxed text-mute">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <NewsletterForm />
      </div>
    </div>
  );
}
