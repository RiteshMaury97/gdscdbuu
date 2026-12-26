import type { Metadata } from "next";
import Link from "next/link";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";
import { eventDate } from "@/lib/events";
export const metadata: Metadata = { title: "My events" };
export const dynamic = "force-dynamic";
export default async function MyEventsPage() {
  const user = await requireUser();
  let registrations: {
    id: string;
    status: string;
    event: Record<string, unknown>;
  }[] = [];
  try {
    const db = getAdminFirestore();
    const snap = await db
      .collectionGroup("registrations")
      .where("organizationId", "==", "gdg")
      .where("uid", "==", user.uid)
      .get();
    registrations = await Promise.all(
      snap.docs.map(async (reg) => {
        const event = await reg.ref.parent.parent?.get();
        return {
          id: reg.id,
          status: String(reg.data().status ?? "registered"),
          event: event?.exists ? { id: event.id, ...event.data() } : {},
        };
      }),
    );
  } catch {}
  const now = Date.now();
  const upcoming = registrations.filter((r) => {
    const value = r.event.startAt as
      | { toDate?: () => Date }
      | string
      | undefined;
    const time =
      typeof value === "object"
        ? value?.toDate?.().getTime()
        : new Date(value ?? "").getTime();
    return typeof time === "number" && Number.isFinite(time) && time >= now;
  });
  const past = registrations.filter((r) => !upcoming.includes(r));
  return (
    <div className="space-y-7">
      <header>
        <p className="text-sm text-mute">Your schedule</p>
        <h1 className="mt-1 text-3xl font-semibold">My events</h1>
        <p className="mt-2 text-mute">
          Your event registrations and attendance.
        </p>
      </header>
      {registrations.length === 0 ? (
        <section className="rounded-2xl border border-border bg-card p-7">
          <h2 className="text-lg font-semibold">No registrations yet</h2>
          <p className="mt-2 text-mute">Explore events and save your spot.</p>
          <Link
            href="/events"
            className="mt-4 inline-flex rounded-full bg-gblue px-5 py-2.5 text-sm text-on-blue"
          >
            Explore events
          </Link>
        </section>
      ) : (
        <>
          <EventGroup title="Upcoming" rows={upcoming} />
          <EventGroup title="Past events" rows={past} />
        </>
      )}
    </div>
  );
}
function EventGroup({
  title,
  rows,
}: {
  title: string;
  rows: { id: string; status: string; event: Record<string, unknown> }[];
}) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-mute">Nothing here yet.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map((row) => {
            const event = row.event;
            const link = String(event.slug ?? "");
            const start = event.startAt as
              | { toDate?: () => Date }
              | string
              | undefined;
            const startValue =
              typeof start === "object"
                ? (start?.toDate?.().toISOString() ?? "")
                : String(start ?? "");
            const online = event.online as { url?: string } | undefined;
            return (
              <article
                key={row.id}
                className="rounded-2xl border border-border bg-card p-5"
              >
                <p className="text-sm text-gblue">{row.status}</p>
                <h3 className="mt-2 text-lg font-semibold">
                  {String(event.title ?? "Event")}
                </h3>
                <p className="mt-1 text-sm text-mute">
                  {eventDate(
                    startValue,
                    String(event.timeZone ?? "Asia/Kolkata"),
                  )}
                </p>
                {(row.status === "registered" ||
                  row.status === "approved" ||
                  row.status === "attended") &&
                  online?.url && (
                    <a
                      className="mt-3 inline-block text-sm text-gblue"
                      href={online.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Join online event
                    </a>
                  )}
                {link && (
                  <Link
                    href={`/events/${link}`}
                    className="mt-3 block text-sm text-gblue"
                  >
                    View event
                  </Link>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
