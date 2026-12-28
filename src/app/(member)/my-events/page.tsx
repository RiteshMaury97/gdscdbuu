import type { Metadata } from "next";
import Link from "next/link";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";
import { eventDate } from "@/lib/events";

export const metadata: Metadata = { title: "My events" };
export const dynamic = "force-dynamic";

type Registration = {
  id: string;
  status: string;
  event: Record<string, unknown>;
};

function dateValue(value: unknown): Date | null {
  if (value && typeof value === "object" && "toDate" in value) {
    const toDate = (value as { toDate?: () => Date }).toDate;
    if (typeof toDate === "function") {
      const date = toDate();
      return Number.isNaN(date.getTime()) ? null : date;
    }
  }
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function statusStyle(status: string) {
  const normalized = status.toLowerCase();
  if (normalized === "attended" || normalized === "approved")
    return "bg-ggreen/10 text-ggreen";
  if (normalized === "waitlisted" || normalized === "pending")
    return "bg-gyellow/20 text-ink";
  if (normalized === "cancelled" || normalized === "rejected")
    return "bg-gred/10 text-gred";
  return "bg-gblue/10 text-gblue";
}

export default async function MyEventsPage() {
  const user = await requireUser();
  let registrations: Registration[] = [];

  try {
    const db = getAdminFirestore();
    const snapshot = await db
      .collectionGroup("registrations")
      .where("organizationId", "==", "gdg")
      .where("uid", "==", user.uid)
      .get();

    registrations = await Promise.all(
      snapshot.docs.map(async (registration) => {
        const eventSnapshot = await registration.ref.parent.parent?.get();
        return {
          id: registration.id,
          status: String(registration.data().status ?? "registered"),
          event: eventSnapshot?.exists
            ? { id: eventSnapshot.id, ...eventSnapshot.data() }
            : {},
        };
      }),
    );
  } catch {
    registrations = [];
  }

  const now = Date.now();
  const ordered = [...registrations].sort((first, second) => {
    const firstTime = dateValue(first.event.startAt)?.getTime() ?? 0;
    const secondTime = dateValue(second.event.startAt)?.getTime() ?? 0;
    return firstTime - secondTime;
  });
  const upcoming = ordered.filter((registration) => {
    const start = dateValue(registration.event.startAt);
    return start !== null && start.getTime() >= now;
  });
  const past = ordered.filter((registration) => !upcoming.includes(registration));

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-7 lg:py-10">
      <header className="overflow-hidden rounded-2xl border border-line bg-card">
        <div aria-hidden="true" className="flex h-1">
          <span className="flex-1 bg-gblue" />
          <span className="flex-1 bg-gred" />
          <span className="flex-1 bg-gyellow" />
          <span className="flex-1 bg-ggreen" />
        </div>
        <div className="flex flex-col gap-5 px-5 py-6 sm:px-8 sm:py-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-gblue">Your schedule</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              My events
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-mute sm:text-base">
              Your registrations, upcoming plans and event history in one place.
            </p>
          </div>
          <Link
            href="/events"
            className="inline-flex min-h-11 w-fit items-center justify-center rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue hover:opacity-90"
          >
            Explore events
          </Link>
        </div>
      </header>

      <section aria-label="Registration summary" className="grid gap-3 sm:grid-cols-3">
        <SummaryCard label="Total registrations" value={registrations.length} />
        <SummaryCard label="Coming up" value={upcoming.length} accent="blue" />
        <SummaryCard label="Past events" value={past.length} accent="green" />
      </section>

      {registrations.length === 0 ? (
        <section className="rounded-2xl border border-line bg-card px-6 py-12 text-center sm:px-10">
          <p className="text-sm font-medium text-gblue">Your event schedule</p>
          <h2 className="mt-2 text-xl font-semibold text-ink">No registrations yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-mute">
            Find a workshop, talk or hackathon and your registration will show up here.
          </p>
          <Link
            href="/events"
            className="mt-5 inline-flex min-h-11 items-center rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
          >
            Browse events
          </Link>
        </section>
      ) : (
        <div className="space-y-9">
          <EventGroup title="Coming up" rows={upcoming} empty="No upcoming events on your schedule." />
          <EventGroup title="Past events" rows={past} empty="Your past events will appear here." />
        </div>
      )}
    </main>
  );
}

function SummaryCard({
  label,
  value,
  accent = "blue",
}: {
  label: string;
  value: number;
  accent?: "blue" | "green";
}) {
  return (
    <div className="rounded-2xl border border-line bg-card p-5">
      <p className="text-sm text-mute">{label}</p>
      <p className={`mt-2 text-3xl font-semibold ${accent === "green" ? "text-ggreen" : "text-gblue"}`}>
        {value}
      </p>
    </div>
  );
}

function EventGroup({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: Registration[];
  empty: string;
}) {
  return (
    <section>
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-sm text-mute">
            {rows.length} {rows.length === 1 ? "event" : "events"}
          </p>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-5 py-7 text-sm text-mute">
          {empty}
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map((row) => {
            const event = row.event;
            const slug = String(event.slug ?? "");
            const start = dateValue(event.startAt);
            const online = event.online as { url?: string } | undefined;
            const joinable = ["registered", "approved", "attended"].includes(
              row.status.toLowerCase(),
            );

            return (
              <article
                key={row.id}
                className="flex h-full flex-col rounded-2xl border border-line bg-card p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${statusStyle(row.status)}`}
                  >
                    {row.status.replaceAll("-", " ")}
                  </span>
                  {typeof event.type === "string" && (
                    <span className="text-sm text-mute">{event.type}</span>
                  )}
                </div>
                <h3 className="mt-4 text-lg font-semibold text-ink">
                  {String(event.title ?? "Event details unavailable")}
                </h3>
                {start && (
                  <p className="mt-2 text-sm text-mute">
                    {eventDate(
                      start.toISOString(),
                      String(event.timeZone ?? "Asia/Kolkata"),
                    )}
                  </p>
                )}
                {typeof event.venue === "object" && event.venue !== null &&
                  "name" in event.venue && (
                    <p className="mt-1 text-sm text-mute">
                      {String(event.venue.name)}
                    </p>
                  )}
                <div className="mt-auto flex flex-wrap gap-3 pt-5">
                  {slug && (
                    <Link
                      href={`/events/${slug}`}
                      className="inline-flex min-h-10 items-center rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-wash"
                    >
                      Event details
                    </Link>
                  )}
                  {joinable && online?.url && (
                    <a
                      className="inline-flex min-h-10 items-center rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue hover:opacity-90"
                      href={online.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Join online
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
