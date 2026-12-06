import type { Metadata } from "next";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { fallbackEvents, dot, text, type EventItem } from "@/lib/data";
import PageHead from "@/components/PageHead";

export const metadata: Metadata = { title: "Events" };
export const revalidate = 60; // refresh from Firestore every minute

async function getEvents(): Promise<EventItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "events"), orderBy("date", "asc")),
    );
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<EventItem, "id">),
    }));
    return items.length ? items : fallbackEvents;
  } catch {
    return fallbackEvents;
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
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-16 md:grid-cols-2 lg:grid-cols-3">
        {events.map((e) => (
          <article
            key={e.id}
            className="flex flex-col rounded-2xl border border-black/10 p-6 transition-shadow hover:shadow-lg"
          >
            <div className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${dot[e.color]}`} />
              <span className={`text-sm font-medium ${text[e.color]}`}>
                {e.tag}
              </span>
            </div>
            <h2 className="mt-4 text-xl font-semibold">{e.title}</h2>
            <p className="mt-2 flex-1 text-mute">{e.desc}</p>
            <p className="mt-5 text-sm text-mute">
              {new Date(e.date).toLocaleDateString("en-IN", {
                dateStyle: "long",
              })}
              <br />
              {e.place}
            </p>
          </article>
        ))}
      </div>
    </>
  );
}
