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
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const upcoming = events.filter(
    (event) =>
      event.startAt &&
      new Date(event.startAt).getTime() >= now &&
      event.status === "published",
  ).length;
  const drafts = events.filter((event) => event.status === "draft").length;
  let registrations = 0;
  try {
    registrations = (
      await getAdminFirestore()
        .collectionGroup("registrations")
        .where("organizationId", "==", "gdg")
        .where("registeredAt", ">=", monthStart)
        .get()
    ).size;
  } catch {
    registrations = 0;
  }
  const past = events.filter(
    (event) => event.endAt && new Date(event.endAt).getTime() < now,
  ).length;
  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-mute">Manage events and registrations</p>
          <h1 className="mt-1 text-3xl font-semibold">Events</h1>
        </div>
        <Link
          href="/admin/events/new"
          className="rounded-full bg-gblue px-5 py-2.5 text-sm font-medium text-on-blue"
        >
          Create event
        </Link>
      </header>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Upcoming", upcoming],
          ["Drafts", drafts],
          ["Registrations this month", registrations],
          ["Past events", past],
        ].map(([label, value]) => (
          <section
            key={label}
            className="rounded-2xl border border-border bg-card p-4 sm:p-5"
          >
            <p className="text-sm text-mute">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </section>
        ))}
      </div>
      <EventList events={events} eventTypes={eventTypeOptions} />
    </div>
  );
}
