import type { Metadata } from "next";
import { dot, type EventItem } from "@/lib/data";
import { MissingEnvError } from "@/lib/env";
import { getAdminFirestore } from "@/lib/auth/server";
import EventsExplorer from "@/components/EventsExplorer";
import { getMasterData } from "@/lib/master-data.server";

export const metadata: Metadata = {
  title: "Events",
  description: "Workshops, hackathons and talks. All free for students.",
};
export const revalidate = 60;

async function getEvents(): Promise<EventItem[]> {
  try {
    const snapshot = await getAdminFirestore()
      .collection("platforms/gdg/events")
      .where("status", "in", ["published", "completed"])
      .get();

    return snapshot.docs
      .map((document) => {
        const data = document.data();
        const startAt = data.startAt?.toDate?.() as Date | undefined;
        const cover = data.cover;
        return {
          id: document.id,
          slug: typeof data.slug === "string" ? data.slug : document.id,
          title: String(data.title ?? "Untitled event"),
          date: startAt ? startAt.toISOString() : String(data.date ?? ""),
          place: String(data.venue?.name ?? data.place ?? data.mode ?? ""),
          desc:
            typeof data.summary === "string"
              ? data.summary
              : typeof data.desc === "string"
                ? data.desc
                : "",
          tag: typeof data.type === "string" ? data.type : "Event",
          color:
            typeof data.color === "string" && data.color in dot
              ? (data.color as EventItem["color"])
              : "blue",
          ...(typeof data.accent === "string" &&
          /^#[\da-f]{6}$/i.test(data.accent)
            ? { accent: data.accent }
            : {}),
          ...(cover && typeof cover.url === "string"
            ? {
                cover: {
                  url: cover.url,
                  width: Number(cover.width) || 1200,
                  height: Number(cover.height) || 675,
                  ...(typeof cover.fileId === "string"
                    ? { fileId: cover.fileId }
                    : {}),
                },
              }
            : {}),
          status:
            data.status === "completed"
              ? ("completed" as const)
              : ("published" as const),
        };
      })
      .sort((first, second) => first.date.localeCompare(second.date));
  } catch (error) {
    console.error(
      error instanceof MissingEnvError
        ? `Missing required environment variable: ${error.envName}`
        : "Public events could not load.",
    );
    return [];
  }
}

export default async function EventsPage() {
  const [events, eventTypes] = await Promise.all([
    getEvents(),
    getMasterData("event-types"),
  ]);
  const eventTypeLabels = new Map(
    eventTypes.map((item) => [item.value, item.label]),
  );
  const eventsWithLabels = events.map((event) => ({
    ...event,
    tag: eventTypeLabels.get(event.tag) ?? event.tag,
  }));
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const filterableTypes = eventTypes
    .filter((eventType) => eventType.on !== false)
    .map(
      (eventType) => eventTypeLabels.get(eventType.value) ?? eventType.label,
    );
  return (
    <EventsExplorer
      events={eventsWithLabels}
      today={today}
      filterableTypes={filterableTypes}
    />
  );
}
