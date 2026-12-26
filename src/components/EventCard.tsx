import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Code2,
  Flame,
  Mic,
  Smartphone,
  Trophy,
} from "lucide-react";
import type { EventItem } from "@/lib/data";

const coverTones = {
  blue: "bg-gblue text-on-blue",
  red: "bg-gred text-on-red",
  yellow: "bg-gyellow text-on-yellow",
  green: "bg-ggreen text-on-green",
} as const;

function eventIcon(tag: string) {
  const normalized = tag.toLowerCase();
  if (normalized.includes("hack")) return Trophy;
  if (normalized.includes("workshop")) return Smartphone;
  if (normalized.includes("talk") || normalized.includes("speaker")) return Mic;
  if (normalized.includes("meet")) return Flame;
  return Code2;
}

function DateBadge({ date }: { date: string }) {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return null;
  const month = value.toLocaleDateString("en-IN", {
    month: "short",
    timeZone: "Asia/Kolkata",
  });
  const day = value.toLocaleDateString("en-IN", {
    day: "numeric",
    timeZone: "Asia/Kolkata",
  });
  return (
    <time
      dateTime={date}
      className="absolute left-4 top-4 z-10 grid min-w-16 place-items-center rounded-xl bg-card px-3 py-2 text-ink shadow-sm"
    >
      <span className="text-xs uppercase text-mute">{month}</span>
      <span className="text-2xl font-semibold leading-tight">{day}</span>
    </time>
  );
}

export function EventCover({
  event,
  className = "h-48",
  priority = false,
}: {
  event: EventItem;
  className?: string;
  priority?: boolean;
}) {
  const Icon = eventIcon(event.tag);
  return (
    <div
      className={`relative isolate overflow-hidden ${coverTones[event.color]} ${className}`}
    >
      {event.cover?.url ? (
        <Image
          src={event.cover.url}
          alt=""
          fill
          priority={priority}
          sizes="(min-width: 1024px) 560px, (min-width: 640px) 50vw, 100vw"
          className="z-0 object-cover"
        />
      ) : (
        <Icon
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 z-0 size-12 -translate-x-1/2 -translate-y-1/2 opacity-90 sm:size-14"
          strokeWidth={1.8}
        />
      )}
      <DateBadge date={event.date} />
      <span className="absolute bottom-4 left-4 z-10 rounded-full bg-ink/75 px-3 py-1 text-xs font-medium text-paper">
        {event.tag}
      </span>
    </div>
  );
}

export default function EventCard({
  event,
  past = false,
}: {
  event: EventItem;
  past?: boolean;
}) {
  const dateLabel = new Date(event.date).toLocaleDateString("en-IN", {
    dateStyle: "long",
    timeZone: "Asia/Kolkata",
  });
  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-card transition-shadow hover:shadow-lg">
      <Link
        href={`/events/${event.slug || event.id}`}
        aria-label={`${event.title}, ${event.tag}`}
        className="flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
      >
        <EventCover event={event} />
        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-ink group-hover:text-gblue">
            {event.title}
          </h2>
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-mute">
            {event.desc}
          </p>
          <p className="mt-4 text-sm text-mute">
            <CalendarDays aria-hidden="true" className="mr-1.5 inline size-4" />
            {dateLabel} <span aria-hidden="true">·</span> {event.place}
          </p>
          <span className="mt-4 text-sm font-semibold text-gblue">
            {past ? "View event details" : "View details"}{" "}
            <ArrowRight aria-hidden="true" className="ml-1 inline size-4" />
          </span>
        </div>
      </Link>
    </article>
  );
}
