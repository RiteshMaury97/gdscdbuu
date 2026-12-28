import Link from "next/link";
import { getAdminFirestore } from "@/lib/auth/server";
import type { EventRecord } from "@/lib/events";
import EventList from "./_components/EventList";
import { getMasterData } from "@/lib/master-data.server";

export const dynamic = "force-dynamic";
function serialize(value: unknown): unknown {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  )
    return (value as { toDate: () => Date }).toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, serialize(child)]),
    );
  return value;
}
export default async function AdminEventsPage() {
  const eventTypes = await getMasterData("event-types");
  let events: EventRecord[] = [];
  try {
    const snapshot = await getAdminFirestore()
      .collection("platforms/gdg/events")
      .get();
    events = snapshot.docs
      .map((doc) => {
        const data = serialize(doc.data()) as Record<string, unknown>;
        return {
          id: doc.id,
          ...data,
          startAt: data.startAt ?? "",
          endAt: data.endAt ?? "",
        } as EventRecord;
      })
      .sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)));
  } catch {
    events = [];
  }
  const eventTypeOptions = [
    ...eventTypes,
    ...[...new Set(events.map((event) => event.type).filter(Boolean))]
      .filter((value) => !eventTypes.some((item) => item.value === value))
      .map((value) => ({ value, label: `${value} · existing` })),
  ];
  const now = Date.now();
  const upcoming = events.filter(
    (event) =>
      event.startAt &&
      new Date(event.startAt).getTime() >= now &&
      event.status === "published",
  ).length;
  const drafts = events.filter((event) => event.status === "draft").length;
  const registrations = events.reduce(
    (total, event) => total + Number(event.counts?.registered ?? 0),
    0,
  );
  const past = events.filter(
    (event) => event.endAt && new Date(event.endAt).getTime() < now,
  ).length;
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-7">
      <div aria-hidden="true" className="grid h-1.5 grid-cols-4 overflow-hidden rounded-full"><span className="bg-gblue" /><span className="bg-gred" /><span className="bg-gyellow" /><span className="bg-ggreen" /></div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-gblue">Chapter administration</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Events</h1>
          <p className="mt-2 text-sm text-mute">Manage events and registrations.</p>
        </div>
        <Link
          href="/admin/events/new"
          className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue hover:opacity-90"
        >
          Create event
        </Link>
      </header>
      <section aria-label="Event statistics" className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-card lg:grid-cols-4">
        {[
          ["Upcoming", upcoming],
          ["Drafts", drafts],
          ["Total registrations", registrations],
          ["Past events", past],
        ].map(([label, value], index) => (
          <div key={String(label)} className={`border-b border-r border-line border-t-4 p-4 last:border-r-0 sm:p-5 lg:border-b-0 ${["border-t-gblue", "border-t-gyellow", "border-t-ggreen", "border-t-gred"][index]}`}>
            <p className="text-xs font-medium text-mute">{label}</p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-ink">{value}</p>
          </div>
        ))}
      </section>
      <EventList events={events} eventTypes={eventTypeOptions} />
    </main>
  );
}
