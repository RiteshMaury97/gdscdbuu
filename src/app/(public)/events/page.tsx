import type { Metadata } from "next";
import { dot, text } from "@/lib/data";
import PageHead from "@/components/PageHead";
import Link from "next/link";
import { getAdminFirestore } from "@/lib/auth/server";
import { MissingEnvError } from "@/lib/env";

export const metadata: Metadata = { title: "Events" };
export const revalidate = 60; // refresh from Firestore every minute

type PublicEvent = { id: string; title: string; date: string; place: string; summary: string; type: string; color: keyof typeof dot; slug: string };

async function getEvents(): Promise<PublicEvent[]> {
  try {
    const snap = await getAdminFirestore()
      .collection("events")
      .where("status", "in", ["published", "completed"])
      .get();
    const items = snap.docs
      .map((d) => {
        const data = d.data();
        const start = data.startAt?.toDate?.() as Date | undefined;
        return {
          id: d.id,
          title: String(data.title ?? ""),
          date: start ? start.toISOString() : String(data.date ?? ""),
          place: String(data.venue?.name ?? data.place ?? data.mode ?? ""),
          summary: typeof data.summary === "string" ? data.summary : "",
          type: typeof data.type === "string" ? data.type : "",
          color: data.color in dot ? data.color as keyof typeof dot : "blue",
          slug: typeof data.slug === "string" ? data.slug : "",
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
    return items;
  } catch (error) {
    console.error(
      error instanceof MissingEnvError
        ? `Missing required environment variable: ${error.envName}`
        : "Public events could not load; using the empty event fallback.",
    );
    return [];
  }
}

export default async function Events() {
  const events = await getEvents();
  return (
    <>
      <PageHead
        title="Events"
        sub="Workshops, hackathons and talks. All free for students."
      />
      {events.length ? <div className="mx-auto grid max-w-6xl gap-6 px-5 py-16 md:grid-cols-2 lg:grid-cols-3">
        {events.map((e) => (
          <Link
            href={`/events/${e.slug}`}
            key={e.id}
            className="flex flex-col rounded-2xl border border-line p-6 transition-shadow hover:shadow-lg"
          >
            <div className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${dot[e.color]}`} />
              <span className={`text-sm font-medium ${text[e.color]}`}>
                {e.type}
              </span>
            </div>
            <h2 className="mt-4 text-xl font-semibold">{e.title}</h2>
            <p className="mt-2 flex-1 text-mute">{e.summary}</p>
            <p className="mt-5 text-sm text-mute">
              {new Date(e.date).toLocaleDateString("en-IN", {
                dateStyle: "long",
              })}
              <br />
              {e.place}
            </p>
          </Link>
        ))}
      </div> : <section className="mx-auto max-w-6xl px-5 py-16"><div className="rounded-2xl border border-border bg-card px-6 py-12 text-center"><h2 className="text-xl font-semibold">No events yet</h2><p className="mt-2 text-mute">We’re planning what’s next. Check back soon for upcoming events.</p></div></section>}
    </>
  );
}
