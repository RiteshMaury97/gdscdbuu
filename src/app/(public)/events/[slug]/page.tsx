import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { getAdminFirestore, SESSION_COOKIE, verifySessionCookie } from "@/lib/auth/server";
import RegisterButton from "./RegisterButton";
import { eventDate } from "@/lib/events";
import type { EventRecord } from "@/lib/events";

export const dynamic = "force-dynamic";
async function findEvent(slug: string) {
  const snap = await getAdminFirestore()
    .collection("events")
    .where("slug", "==", slug)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  const event = doc.data();
  if (!["published", "completed", "cancelled"].includes(event.status))
    return null;
  const toIso = (value: unknown) => {
    if (value && typeof value === "object" && "toDate" in value) {
      const date = (value as { toDate: () => Date }).toDate();
      return Number.isNaN(date.getTime()) ? "" : date.toISOString();
    }
    return typeof value === "string" ? value : "";
  };
  return {
    ...event,
    id: doc.id,
    startAt: toIso(event.startAt),
    endAt: toIso(event.endAt),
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
export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = await findEvent(slug);
  if (!event) notFound();
  const start = event.startAt;
  const ended = start ? new Date(start).getTime() < Date.now() : false;
  const token = await verifySessionCookie((await cookies()).get(SESSION_COOKIE)?.value);
  let registrationStatus = "";
  if (token) {
    const registration = await getAdminFirestore().collection("events").doc(event.id).collection("registrations").doc(token.uid).get();
    registrationStatus = String(registration.data()?.status ?? "");
  }
  return (
    <article className="mx-auto max-w-5xl px-5 py-12">
      <div className="overflow-hidden rounded-3xl border border-border bg-card">
        {event.cover?.url && (
          <Image
            src={event.cover.url}
            alt=""
            width={1600}
            height={900}
            className="max-h-[480px] w-full object-cover"
          />
        )}
        <div className="p-6 sm:p-10">
          <p className="text-sm font-medium text-gblue">
            {event.type} ·{" "}
            {event.status === "cancelled" ? "Cancelled" : event.mode}
          </p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-5xl">
            {event.title}
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-mute">{event.summary}</p>
          <p className="mt-5 text-sm text-mute">
            {eventDate(start, event.timeZone)}
            {event.venue?.name ? ` · ${event.venue.name}` : ""}
          </p>
          {event.status === "cancelled" && (
            <p
              role="alert"
              className="mt-5 rounded-xl bg-gred/10 p-4 text-gred"
            >
              This event has been cancelled.
            </p>
          )}
          <div className="mt-7">
            <RegisterButton
              eventId={event.id}
              slug={slug}
              ended={ended || event.status !== "published"}
              initialStatus={registrationStatus}
            />
          </div>
          <section className="prose mt-10 max-w-none whitespace-pre-wrap">
            <h2 className="text-xl font-semibold">About this event</h2>
            <p className="mt-3 text-mute">{event.description}</p>
          </section>
          {event.venue?.address && (
            <section className="mt-8">
              <h2 className="font-semibold">Venue</h2>
              <p className="mt-2 text-mute">
                {event.venue.name} · {event.venue.address}
              </p>
            </section>
          )}
        </div>
      </div>
    </article>
  );
}
