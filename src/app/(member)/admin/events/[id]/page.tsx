import { notFound } from "next/navigation";
import Link from "next/link";
import { getAdminFirestore } from "@/lib/auth/server";
import EventForm from "../_components/EventForm";
import type { StoredImage } from "@/lib/imagekit/types";
import { getMasterData } from "@/lib/master-data.server";
import { ArrowLeft } from "lucide-react";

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
  const [snap, eventTypes, eventModes] = await Promise.all([
    getAdminFirestore().collection("platforms/gdg/events").doc(id).get(),
    getMasterData("event-types"),
    getMasterData("event-modes"),
  ]);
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
    registrationLink: String(data.registrationLink ?? ""),
    type: String(data.type ?? eventTypes[0]?.value ?? ""),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    color: String(data.color ?? "blue"),
    accent: String(data.accent ?? ""),
    startAt: valueDate(data.startAt),
    endAt: valueDate(data.endAt),
    timeZone: String(data.timeZone ?? "Asia/Kolkata"),
    mode: String(data.mode ?? eventModes[0]?.value ?? ""),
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
  const availableEventModes = eventModes.filter(
    (item) => item.on !== false || item.value === initial.mode,
  );
  const availableEventTypes = eventTypes.filter(
    (item) => item.on !== false || item.value === initial.type,
  );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/events" className="text-sm text-gblue">
            <ArrowLeft aria-hidden="true" className="mr-1 inline size-4" />
            Events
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
      <EventForm
        id={id}
        initial={initial}
        eventTypes={[
          ...availableEventTypes,
          ...(availableEventTypes.some((item) => item.value === initial.type)
            ? []
            : [
                {
                  value: String(initial.type),
                  label: `${String(initial.type)} (hidden)`,
                },
              ]),
        ]}
        eventModes={[
          ...availableEventModes,
          ...(availableEventModes.some((item) => item.value === initial.mode)
            ? []
            : [
                {
                  value: String(initial.mode),
                  label: `${String(initial.mode)} (hidden)`,
                },
              ]),
        ]}
      />
    </div>
  );
}
