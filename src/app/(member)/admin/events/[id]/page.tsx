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
  const snap = await getAdminFirestore().collection("events").doc(id).get();
  if (!snap.exists) notFound();
  const data = snap.data()!;
  const initial = {
    ...data,
    startAt: valueDate(data.startAt),
    endAt: valueDate(data.endAt),
    cover: data.cover as StoredImage | undefined,
    closesAt: valueDate(
      (data.registration as { closesAt?: unknown } | undefined)?.closesAt,
    ),
  } as Record<string, string | boolean | StoredImage>;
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
