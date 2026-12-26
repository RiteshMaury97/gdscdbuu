import { notFound } from "next/navigation";
import Link from "next/link";
import { getAdminFirestore } from "@/lib/auth/server";
import EventForm from "../_components/EventForm";
import type { StoredImage } from "@/lib/imagekit/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit event" };
function valueDate(value: unknown) {
  const date =
    value && typeof value === "object" && "toDate" in value
      ? (value as { toDate: () => Date }).toDate()
      : value instanceof Date
        ? value
        : typeof value === "string"
          ? new Date(value)
          : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export default async function EditEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const snap = await getAdminFirestore()
    .collection("platforms/gdg/events")
    .doc(id)
    .get();
  if (!snap.exists) notFound();
  const data = snap.data()!;
  const registration =
    data.registration && typeof data.registration === "object"
      ? data.registration
      : {};
  const venue = data.venue && typeof data.venue === "object" ? data.venue : {};
  const online =
    data.online && typeof data.online === "object" ? data.online : {};
  const initial = {
    title: String(data.title ?? ""),
    slug: String(data.slug ?? ""),
    summary: String(data.summary ?? ""),
    description: String(data.description ?? ""),
    type: String(data.type ?? "Workshop"),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    color: String(data.color ?? "blue"),
    startAt: valueDate(data.startAt),
    endAt: valueDate(data.endAt),
    timeZone: String(data.timeZone ?? "Asia/Kolkata"),
    mode: String(data.mode ?? "offline"),
    venue: {
      name: String(venue.name ?? ""),
      address: String(venue.address ?? ""),
      mapUrl: String(venue.mapUrl ?? ""),
    },
    online: {
      platform: String(online.platform ?? ""),
      url: String(online.url ?? ""),
    },
    cover: data.cover as StoredImage | undefined,
    registration: {
      open: Boolean(registration.open),
      waitlist: Boolean(registration.waitlist),
      requireApproval: Boolean(registration.requireApproval),
      capacity:
        typeof registration.capacity === "number" ? registration.capacity : "",
      closesAt: valueDate(registration.closesAt),
    },
    featured: Boolean(data.featured),
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/events" className="text-sm text-gblue">
            ← Events
          </Link>
          <h1 className="mt-3 text-3xl font-semibold">Edit event</h1>
          <p className="mt-1 text-sm text-mute">
            Status: {String(data.status ?? "draft")}
          </p>
        </div>
        <Link
          href={`/admin/events/${id}/registrations`}
          className="rounded-full border border-border px-4 py-2 text-sm"
        >
          Manage registrations
        </Link>
      </div>
      <EventForm id={id} initial={initial} />
    </div>
  );
}
