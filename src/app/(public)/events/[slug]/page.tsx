import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { ArrowLeft, ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import Brackets from "@/components/Brackets";
import EventShareButton from "./EventShareButton";
import RegisterButton from "./RegisterButton";
import {
  getAdminFirestore,
  activeSessionCookieName,
  verifySessionCookie,
} from "@/lib/auth/server";
import type { EventRecord } from "@/lib/events";
import { getMasterData } from "@/lib/master-data.server";
import { formatDate, formatTime } from "@/lib/date";

export const dynamic = "force-dynamic";

async function findEvent(slug: string) {
  const snap = await getAdminFirestore()
    .collection("platforms/gdg/events")
    .where("slug", "==", slug)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  const event = doc.data();
  if (!["published", "completed", "cancelled"].includes(event.status))
    return null;
  const toIso = (value: unknown) => {
    if (value instanceof Date)
      return Number.isNaN(value.getTime()) ? "" : value.toISOString();
    if (
      value &&
      typeof value === "object" &&
      "toDate" in value &&
      typeof value.toDate === "function"
    ) {
      const date = value.toDate();
      return Number.isNaN(date.getTime()) ? "" : date.toISOString();
    }
    return typeof value === "string" ? value : "";
  };
  const fields = { ...event };
  delete fields.createdAt;
  delete fields.updatedAt;
  const registration = fields.registration;
  delete fields.registration;
  let safeRegistration = registration;
  if (registration && typeof registration === "object") {
    const { closesAt, ...registrationFields } = registration;
    safeRegistration = {
      ...registrationFields,
      ...(closesAt != null ? { closesAt: toIso(closesAt) } : {}),
    };
  }
  return {
    ...fields,
    id: doc.id,
    startAt: toIso(event.startAt),
    endAt: toIso(event.endAt),
    ...(safeRegistration ? { registration: safeRegistration } : {}),
  } as EventRecord;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await findEvent(slug);
  return event
    ? {
        title: event.title,
        description: event.summary,
        openGraph: {
          title: event.title,
          description: event.summary,
          images: event.cover?.url ? [event.cover.url] : [],
        },
      }
    : { title: "Event not found" };
}

function dateTime(
  value: string,
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
) {
  if (!value) return "Time to be announced";
  return options.hour || options.minute
    ? formatTime(value, timeZone)
    : formatDate(value, timeZone);
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [event, eventTypes, eventModes] = await Promise.all([
    findEvent(slug),
    getMasterData("event-types"),
    getMasterData("event-modes"),
  ]);
  if (!event) notFound();
  const eventTypeLabel =
    eventTypes.find((item) => item.value === event.type)?.label ?? event.type;
  const eventModeLabel =
    eventModes.find((item) => item.value === event.mode)?.label ?? event.mode;

  const now = Date.now();
  const startMs = event.startAt ? new Date(event.startAt).getTime() : 0;
  const endMs = event.endAt ? new Date(event.endAt).getTime() : startMs;
  const ended = endMs > 0 ? endMs < now : startMs > 0 ? startMs < now : false;
  const registrationClosed =
    ended ||
    event.status !== "published" ||
    event.registration?.open === false ||
    (event.registration?.closesAt
      ? new Date(event.registration.closesAt).getTime() < now
      : false);
  const token = await verifySessionCookie(
    (await cookies()).get(activeSessionCookieName())?.value,
  );
  let registrationStatus = "";
  if (token) {
    const registration = await getAdminFirestore()
      .collection("platforms/gdg/events")
      .doc(event.id)
      .collection("registrations")
      .doc(token.uid)
      .get();
    registrationStatus = String(registration.data()?.status ?? "");
  }
  const timeZone = event.timeZone || "Asia/Kolkata";
  const registered = event.counts?.registered ?? 0;
  const capacity = event.registration?.capacity ?? undefined;
  const registrationLink = (() => {
    try {
      const link = new URL(event.registrationLink ?? "");
      return link.protocol === "https:" ? link.toString() : "";
    } catch {
      return "";
    }
  })();
  const remaining = capacity ? Math.max(capacity - registered, 0) : undefined;
  const fill = capacity ? Math.min((registered / capacity) * 100, 100) : 0;
  const venueName =
    event.venue?.name || event.online?.platform || "Venue to be announced";
  const shareUrl = `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/events/${event.slug}`;
  const calendarStart = event.startAt
    ? new Date(event.startAt).toISOString().replace(/[-:]|\.\d{3}/g, "")
    : "";
  const calendarEnd = event.endAt
    ? new Date(event.endAt).toISOString().replace(/[-:]|\.\d{3}/g, "")
    : "";
  const calendarHref =
    calendarStart && calendarEnd
      ? `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: event.title, dates: `${calendarStart}/${calendarEnd}`, location: venueName, details: event.summary })}`
      : `https://calendar.google.com/calendar/`;

  return (
    <article className="mx-auto max-w-7xl px-5 pb-16 pt-6 sm:px-8 sm:pt-8">
      <Link
        href="/events"
        className="inline-flex items-center gap-2 text-sm text-mute transition-colors hover:text-gblue"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        <span>All events</span>
      </Link>

      <div className="relative mt-6 flex aspect-[2.15/1] max-h-[430px] min-h-44 items-center justify-center overflow-hidden rounded-3xl border border-line bg-wash sm:aspect-[2.6/1]">
        {event.cover?.url ? (
          <Image
            src={event.cover.url}
            alt={`Cover for ${event.title}`}
            fill
            priority
            sizes="(min-width: 1280px) 1200px, 100vw"
            className="object-contain"
          />
        ) : (
          <Brackets className="h-20 w-40 sm:h-28 sm:w-56" />
        )}
      </div>

      <header className="mt-6">
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-gblue/10 px-4 py-1.5 text-sm font-medium text-gblue">
            {eventTypeLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-wash px-4 py-1.5 text-sm capitalize text-mute">
            <MapPin size={15} />
            {eventModeLabel}
          </span>
          {event.status === "cancelled" && (
            <span className="rounded-full bg-gred/10 px-4 py-1.5 text-sm font-medium text-gred">
              Cancelled
            </span>
          )}
        </div>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">
          {event.title}
        </h1>
        <p className="mt-2 max-w-3xl text-lg text-mute sm:text-xl">
          {event.summary}
        </p>
      </header>

      {event.status === "cancelled" && (
        <p role="alert" className="mt-6 rounded-2xl bg-gred/10 p-4 text-gred">
          This event has been cancelled.
        </p>
      )}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.95fr)] lg:gap-10">
        <div className="divide-y divide-line">
          {event.description && (
            <section className="pb-7">
              <h2 className="text-xl font-semibold">About this event</h2>
              <p className="mt-3 whitespace-pre-line leading-7 text-mute">
                {event.description}
              </p>
            </section>
          )}
          {event.agenda?.length ? (
            <section className="py-7">
              <h2 className="text-xl font-semibold">Agenda</h2>
              <ul className="mt-4">
                {event.agenda.map((item) => (
                  <li
                    key={`${item.time}-${item.title}`}
                    className="flex gap-5 border-t border-line py-3 text-sm sm:text-base"
                  >
                    <span className="w-24 shrink-0 font-medium text-mute">
                      {item.time}
                    </span>
                    <span>{item.title}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {event.speakers?.length ? (
            <section className="py-7">
              <h2 className="text-xl font-semibold">Speakers</h2>
              <ul className="mt-4 flex flex-wrap gap-6">
                {event.speakers.map((speaker) => (
                  <li key={speaker.name} className="flex items-center gap-3">
                    <span
                      className="flex size-14 items-center justify-center rounded-full bg-gred text-lg font-semibold text-on-red"
                      aria-hidden
                    >
                      {speaker.name.charAt(0)}
                    </span>
                    <span>
                      <b className="block font-medium">{speaker.name}</b>
                      <span className="text-sm text-mute">{speaker.role}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {(event.venue?.name ||
            event.venue?.address ||
            event.venue?.mapUrl) && (
            <section className="pt-7">
              <h2 className="text-xl font-semibold">Venue</h2>
              <div className="mt-3 flex gap-3">
                <MapPin className="mt-0.5 shrink-0 text-mute" size={20} />
                <div>
                  <p>{event.venue.name}</p>
                  {event.venue.address && (
                    <p className="mt-1 text-mute">{event.venue.address}</p>
                  )}
                  {event.venue.mapUrl && (
                    <a
                      href={event.venue.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-block text-gblue hover:underline"
                    >
                      Get directions
                      <ArrowUpRight
                        aria-hidden="true"
                        className="ml-1 inline size-4"
                      />
                    </a>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>

        <aside
          aria-label="Event registration"
          className="overflow-hidden rounded-3xl border border-line bg-card lg:sticky lg:top-24"
        >
          <div className="flex h-1.5" aria-hidden="true">
            <span className="flex-1 bg-gblue" />
            <span className="flex-1 bg-gred" />
            <span className="flex-1 bg-gyellow" />
            <span className="flex-1 bg-ggreen" />
          </div>
          <div className="p-5 sm:p-6">
            <div className="flex gap-4">
              <CalendarDays className="mt-0.5 shrink-0 text-mute" size={21} />
              <div>
                <p className="font-semibold">
                  {dateTime(event.startAt, timeZone, {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })}
                </p>
                <p className="text-mute">
                  {dateTime(event.startAt, timeZone, {
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  to{" "}
                  {dateTime(event.endAt, timeZone, {
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  {timeZone === "Asia/Kolkata" ? "IST" : timeZone}
                </p>
              </div>
            </div>
            <div className="mt-4 flex gap-4 border-t border-line pt-4">
              <MapPin className="mt-0.5 shrink-0 text-mute" size={21} />
              <p>{venueName}</p>
            </div>
            {!registrationLink && capacity ? (
              <div className="mt-5 border-t border-line pt-4">
                <div className="mb-2 flex justify-between gap-3 text-sm text-mute">
                  <span>
                    {remaining === 0
                      ? "Event is full"
                      : `${remaining} spots left`}
                  </span>
                  <span>
                    {registered} / {capacity}
                  </span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-wash"
                  role="progressbar"
                  aria-valuenow={Math.round(fill)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Spots taken"
                >
                  <div
                    className="h-full rounded-full bg-gblue"
                    style={{ width: `${fill}%` }}
                  />
                </div>
              </div>
            ) : null}
            <div className="mt-5">
              {registrationLink ? (
                registrationClosed ? (
                  <p className="rounded-full border border-line px-4 py-3 text-center text-sm font-semibold text-mute">
                    Registration is closed
                  </p>
                ) : (
                  <a
                    href={registrationLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-full bg-gblue px-5 py-3 text-center text-sm font-semibold text-on-blue transition-opacity hover:opacity-90"
                  >
                    Register for this event
                    <ArrowUpRight
                      aria-hidden="true"
                      className="ml-1 inline size-4"
                    />
                  </a>
                )
              ) : (
                <RegisterButton
                  eventId={event.id}
                  slug={slug}
                  ended={registrationClosed}
                  initialStatus={registrationStatus}
                />
              )}
            </div>
            <p className="mt-3 text-center text-sm text-mute">
              {event.registration?.requireApproval
                ? "Registration requires approval"
                : "Free to attend"}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <a
                href={calendarHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl border border-line px-3 py-3 text-center text-sm transition-colors hover:bg-wash"
              >
                Add to calendar
              </a>
              <EventShareButton url={shareUrl} />
            </div>
          </div>
        </aside>
      </div>
    </article>
  );
}
