"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import EventCard, { EventCover } from "@/components/EventCard";
import type { EventItem } from "@/lib/data";
import { formatDate } from "@/lib/date";

type When = "upcoming" | "past";

function localDateKey(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const part = (type: "year" | "month" | "day") =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export default function EventsExplorer({
  events,
  today,
  filterableTypes,
}: {
  events: EventItem[];
  today: string;
  filterableTypes?: string[];
}) {
  const [when, setWhen] = useState<When>("upcoming");
  const [type, setType] = useState("All");
  const types = useMemo(() => {
    const available = filterableTypes ? new Set(filterableTypes) : null;
    return [
      "All",
      ...Array.from(
        new Set(
          events
            .map((event) => event.tag)
            .filter((tag) => !available || available.has(tag)),
        ),
      ),
    ];
  }, [events, filterableTypes]);

  const list = useMemo(() => {
    const isPast = (event: EventItem) =>
      event.status === "completed" || localDateKey(event.date) < today;
    return events
      .filter(
        (event) =>
          (when === "past" ? isPast(event) : !isPast(event)) &&
          (type === "All" || event.tag === type),
      )
      .sort((first, second) =>
        when === "upcoming"
          ? first.date.localeCompare(second.date)
          : second.date.localeCompare(first.date),
      );
  }, [events, today, type, when]);

  const featured = when === "upcoming" ? list[0] : undefined;
  const remaining = featured ? list.slice(1) : list;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-5 rounded-3xl border border-line bg-card px-6 py-8 sm:px-10 sm:py-9 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            Events
          </h1>
          <p className="mt-2 text-lg text-mute">
            Workshops, hackathons and talks. All free for students.
          </p>
        </div>
        <div
          role="group"
          aria-label="Show upcoming or past events"
          className="inline-flex w-fit rounded-full border border-line p-1"
        >
          {(["upcoming", "past"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={when === value}
              onClick={() => setWhen(value)}
              className={`rounded-full px-4 py-2 text-sm font-medium capitalize transition-colors sm:px-5 ${when === value ? "bg-gblue text-on-blue" : "text-mute hover:bg-wash hover:text-ink"}`}
            >
              {value}
            </button>
          ))}
        </div>
      </header>

      <div
        role="group"
        aria-label="Filter events by type"
        className="mt-6 flex gap-2 overflow-x-auto pb-1"
      >
        {types.map((eventType) => (
          <button
            key={eventType}
            type="button"
            aria-pressed={type === eventType}
            onClick={() => setType(eventType)}
            className={`shrink-0 rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${type === eventType ? "border-gblue bg-gblue/10 text-gblue" : "border-line text-ink hover:bg-wash"}`}
          >
            {eventType}
          </button>
        ))}
      </div>

      {featured && (
        <article className="mt-6 grid overflow-hidden rounded-3xl border border-line bg-card md:grid-cols-2">
          <Link
            href={`/events/${featured.slug || featured.id}`}
            aria-label={`View ${featured.title}`}
            className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
          >
            <EventCover
              event={featured}
              className="h-56 md:h-full md:min-h-80"
              priority
            />
          </Link>
          <div className="flex flex-col items-start justify-center p-6 sm:p-8 lg:p-10">
            <span className="text-sm font-semibold text-gblue">Next up</span>
            <h2 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
              {featured.title}
            </h2>
            <p className="mt-3 text-mute">{featured.desc}</p>
            <p className="mt-4 text-sm text-mute">
              {formatDate(featured.date)}
              {featured.place ? ` · ${featured.place}` : ""}
            </p>
            <Link
              href={`/events/${featured.slug || featured.id}`}
              className="mt-5 rounded-full bg-gblue px-6 py-3 font-semibold text-on-blue hover:bg-gblue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
            >
              Register
            </Link>
          </div>
        </article>
      )}

      {remaining.length > 0 && (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {remaining.map((event) => (
            <EventCard key={event.id} event={event} past={when === "past"} />
          ))}
        </div>
      )}

      {list.length === 0 && (
        <p
          role="status"
          className="mt-6 rounded-2xl border border-line bg-card px-5 py-12 text-center text-mute"
        >
          No {when} events in this category yet. Check back soon or{" "}
          <Link href="/newsletter" className="font-medium text-gblue underline">
            subscribe to the newsletter
          </Link>
          .
        </p>
      )}
    </div>
  );
}
