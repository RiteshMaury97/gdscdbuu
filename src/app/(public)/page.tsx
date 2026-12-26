import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Braces,
  CalendarDays,
  Code2,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import FeatureTile from "@/components/FeatureTile";
import GdgLogo3D from "@/components/GdgLogo3D";
import {
  dot,
  faqs,
  homeIdeas,
  homePillars,
  homeSteps,
  homeTeamAreas,
  homeTerminalCommands,
  homeTopics,
} from "@/lib/data";
import { getAdminFirestore } from "@/lib/auth/server";
import { MissingEnvError } from "@/lib/env";
import { HomeIdeaPicker, HomeTerminal } from "./_components/HomeInteractions";

export const metadata: Metadata = {
  title: "GDG on Campus DBUU",
  description:
    "Learn Google technologies by building with peers at GDG on Campus DBUU.",
};

export const revalidate = 60;

type HomeEvent = {
  id: string;
  slug: string;
  title: string;
  place: string;
  date: string;
  color: keyof typeof dot;
};

const pillarTones = {
  blue: "blue",
  red: "red",
  yellow: "yellow",
  green: "green",
} as const;

const pillarIcons = [BookOpen, Code2, UsersRound, TrendingUp] as const;

const teamTones = {
  blue: "border-gblue",
  red: "border-gred",
  yellow: "border-gyellow",
  green: "border-ggreen",
} as const;

export default async function Home() {
  let events: HomeEvent[] = [];
  try {
    const snapshot = await getAdminFirestore()
      .collection("platforms/gdg/events")
      .where("status", "==", "published")
      .get();
    events = snapshot.docs
      .map((eventDoc) => {
        const event = eventDoc.data();
        const startAt = event.startAt?.toDate?.() as Date | undefined;
        const color = ["blue", "red", "yellow", "green"].includes(event.color)
          ? (event.color as HomeEvent["color"])
          : "blue";
        return {
          id: eventDoc.id,
          slug: typeof event.slug === "string" ? event.slug : "",
          title: typeof event.title === "string" ? event.title : "",
          place: typeof event.venue?.name === "string" ? event.venue.name : "",
          date: startAt?.toISOString() ?? "",
          color,
        };
      })
      .filter(
        (event) =>
          event.title &&
          event.slug &&
          event.date &&
          new Date(event.date).getTime() >= Date.now(),
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 3);
  } catch (error) {
    console.error(
      error instanceof MissingEnvError
        ? `Missing required environment variable: ${error.envName}`
        : "Home events could not load; using the empty event fallback.",
    );
  }

  const eventOutput = events.length
    ? events
        .map((event) => `${event.title} · ${event.place || "Details online"}`)
        .join("\n")
    : "No upcoming events are listed yet. Check back soon.";

  return (
    <div className="overflow-hidden">
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 md:min-h-[610px] md:grid-cols-[1.08fr_.92fr] md:gap-12 md:py-20">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-4 py-2 text-sm text-mute">
            <span className="size-2 rounded-full bg-ggreen" />
            GDG on Campus · Dev Bhoomi Uttarakhand University
          </p>
          <h1 className="mt-6 max-w-3xl text-5xl font-semibold leading-[1.02] tracking-tight text-ink sm:text-6xl md:text-7xl">
            Code together.
            <br />
            Ship something real.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-mute sm:text-xl">
            Learn Google technologies by building with your peers. Bring an
            idea, find your people and make something you can share.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-full bg-gblue px-6 py-3 font-medium text-on-blue transition-colors hover:bg-gblue/90"
            >
              Join the community{" "}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <Link
              href="/events"
              className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-6 py-3 font-medium text-ink transition-colors hover:bg-wash"
            >
              See upcoming events
            </Link>
          </div>
        </div>

        <div className="relative aspect-square w-full">
          <div className="relative h-full">
            <GdgLogo3D />
          </div>
          <p
            id="home-logo-instructions"
            className="pointer-events-none absolute bottom-8 left-0 right-0 text-center text-sm text-mute"
          >
            Drag to spin. Tap to burst.
          </p>
        </div>
      </section>

      <section
        aria-label="Topics we explore"
        className="border-y border-line bg-wash"
      >
        <ul className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-5 py-5 text-sm font-medium text-mute sm:gap-x-12 sm:px-6 sm:text-base">
          {homeTopics.map((topic, index) => {
            const topicColors = ["blue", "red", "yellow", "green"] as const;
            const color = topicColors[index % topicColors.length];
            return (
              <li key={topic} className="flex items-center gap-3">
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className={`size-1.5 rounded-full ${dot[color]}`}
                  />
                )}
                {topic}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mx-auto grid max-w-6xl gap-7 px-5 py-16 sm:px-6 sm:py-20 md:grid-cols-[.8fr_1.2fr] md:items-start md:gap-14">
        <div>
          <p className="text-sm font-medium text-gblue">Start with an idea</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            What do you want to build?
          </h2>
          <p className="mt-3 max-w-md leading-relaxed text-mute">
            Pick a direction. We’ll point you toward a first project to try.
          </p>
        </div>
        <HomeIdeaPicker ideas={homeIdeas} />
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-6 sm:pb-20">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-gblue">Learn by doing</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">
              Make room to grow
            </h2>
          </div>
          <Link
            href="/about"
            className="hidden items-center gap-1 text-sm font-medium text-gblue hover:underline sm:inline-flex"
          >
            About us <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {homePillars.map((pillar, index) => {
            const Icon = pillarIcons[index];
            return (
              <FeatureTile
                key={pillar.title}
                title={pillar.title}
                text={pillar.description}
                tone={pillarTones[pillar.tone]}
                icon={<Icon aria-hidden="true" className="size-5" />}
              />
            );
          })}
        </div>
      </section>

      <section
        id="events"
        className="border-y border-line bg-wash py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-gblue">Save your spot</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight">
                Coming up
              </h2>
            </div>
            <Link
              href="/events"
              className="inline-flex items-center gap-1 text-sm font-medium text-gblue hover:underline"
            >
              All events <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          {events.length ? (
            <ul className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <li key={event.id}>
                  <Link
                    href={`/events/${event.slug}`}
                    className="group flex h-full min-h-44 flex-col rounded-2xl border border-line bg-card p-5 transition-colors hover:border-gblue/50 hover:bg-paper"
                  >
                    <span
                      className={`mb-5 size-2.5 rounded-full ${dot[event.color]}`}
                    />
                    <h3 className="text-lg font-semibold group-hover:text-gblue">
                      {event.title}
                    </h3>
                    <p className="mt-1 text-sm text-mute">
                      {event.place || "Venue details on event page"}
                    </p>
                    <span className="mt-auto flex items-center gap-2 pt-5 text-sm text-mute">
                      <CalendarDays aria-hidden="true" className="size-4" />
                      <time dateTime={event.date}>
                        {new Date(event.date).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "Asia/Kolkata",
                        })}
                      </time>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="ml-auto size-4 text-gblue"
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-line bg-card px-6 py-10 text-center">
              <p className="font-medium">No upcoming events just yet.</p>
              <p className="mt-1 text-sm text-mute">
                Check the events page soon for the next chance to build
                together.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-20">
        <div className="grid gap-8 md:grid-cols-[.7fr_1.3fr] md:gap-14">
          <div>
            <p className="text-sm font-medium text-gblue">Your first steps</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">
              How to join
            </h2>
            <p className="mt-3 leading-relaxed text-mute">
              No special experience needed. Start where you are and learn with
              the community.
            </p>
          </div>
          <ol className="divide-y divide-line border-y border-line">
            {homeSteps.map((step) => (
              <li
                key={step.number}
                className="grid gap-3 py-5 sm:grid-cols-[56px_1fr_auto] sm:items-center"
              >
                <span className="font-mono text-sm font-semibold text-gblue">
                  {step.number}
                </span>
                <div>
                  <h3 className="font-semibold">{step.title}</h3>
                  <p className="mt-1 text-sm text-mute">{step.description}</p>
                </div>
                <Link
                  href={step.href}
                  className="inline-flex items-center gap-1 text-sm font-medium text-gblue hover:underline sm:justify-self-end"
                >
                  {step.action}{" "}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-y border-line bg-wash py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-gblue">
                Everyone has a part
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight">
                Find your team
              </h2>
            </div>
            <Link
              href="/team"
              className="inline-flex items-center gap-1 text-sm font-medium text-gblue hover:underline"
            >
              Meet the team <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {homeTeamAreas.map((area) => (
              <li
                key={area.title}
                className={`rounded-2xl border-l-4 ${teamTones[area.tone]} bg-card p-5`}
              >
                <h3 className="font-semibold">{area.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">
                  {area.description}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-5 py-16 sm:px-6 sm:py-20 md:grid-cols-[.7fr_1.3fr] md:items-center md:gap-14">
        <div>
          <p className="text-sm font-medium text-gblue">A tiny command line</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">
            Try the terminal
          </h2>
          <p className="mt-3 leading-relaxed text-mute">
            Type a command to learn a little more about the chapter.
          </p>
          <Braces aria-hidden="true" className="mt-5 size-8 text-gblue" />
        </div>
        <HomeTerminal
          commands={homeTerminalCommands}
          eventOutput={eventOutput}
        />
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-6 sm:pb-20">
        <div className="mb-5">
          <p className="text-sm font-medium text-gblue">Good to know</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">
            Questions students ask
          </h2>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {faqs.slice(0, 3).map((faq) => (
            <details key={faq.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium marker:hidden">
                {faq.q}
                <span
                  aria-hidden="true"
                  className="text-xl font-normal text-gblue transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="max-w-3xl pt-3 leading-relaxed text-mute">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
        <Link
          href="/faq"
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-gblue hover:underline"
        >
          More questions <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-14 sm:px-6 sm:pb-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink px-6 py-10 text-on-ink sm:px-10 sm:py-12 md:px-14">
          <div
            className="absolute inset-x-0 top-0 grid h-1 grid-cols-4"
            aria-hidden="true"
          >
            <span className="bg-gblue" />
            <span className="bg-gred" />
            <span className="bg-gyellow" />
            <span className="bg-ggreen" />
          </div>
          <div className="relative max-w-2xl">
            <p className="text-sm font-medium text-on-ink/70">
              Stay in the loop
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              One email a month. Plenty to build on.
            </h2>
            <p className="mt-3 max-w-xl text-on-ink/75">
              Get chapter news, upcoming events and ways to get involved.
            </p>
            <Link
              href="/newsletter"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-gyellow px-6 py-3 font-medium text-on-yellow transition-colors hover:bg-gyellow/90"
            >
              Subscribe to the newsletter
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
        <p className="mx-auto mt-8 max-w-3xl text-center text-xs leading-relaxed text-mute">
          GDG on Campus DBUU is a student community. Its activities and opinions
          are independent and should not be attributed to Google as a company.
        </p>
      </section>
    </div>
  );
}
