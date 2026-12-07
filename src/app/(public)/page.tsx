import Link from "next/link";
import Brackets from "@/components/Brackets";
import { dot } from "@/lib/data";
import { getAdminFirestore } from "@/lib/auth/server";
import { MissingEnvError } from "@/lib/env";

export const revalidate = 60;

const pillars = [
  {
    t: "Learn",
    d: "Study jams and workshops on Android, Flutter, Firebase, Cloud and AI.",
    c: "bg-gblue",
  },
  {
    t: "Build",
    d: "Hackathons and project nights where ideas become working apps.",
    c: "bg-gred",
  },
  {
    t: "Connect",
    d: "Meet seniors, alumni and Google Developer Experts.",
    c: "bg-gyellow",
  },
  {
    t: "Grow",
    d: "Leadership roles, certificates and portfolio-ready projects.",
    c: "bg-ggreen",
  },
];

export default async function Home() {
  let events: {id:string;title:string;place:string;date:string;color:"blue"|"red"|"yellow"|"green";slug?:string}[] = [];
  try {
    const snapshot = await getAdminFirestore().collection("events").where("status","==","published").get();
    events = snapshot.docs.map((doc)=>{const event=doc.data();const start=event.startAt?.toDate?.() as Date|undefined;return{id:doc.id,title:typeof event.title==="string"?event.title:"",place:typeof event.venue?.name==="string"?event.venue.name:"",date:start?.toISOString()??"",color:event.color??"blue",slug:typeof event.slug==="string"?event.slug:undefined};}).filter((event)=>event.title&&event.slug&&event.date&&new Date(event.date).getTime()>=Date.now()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);
  } catch (error) {
    console.error(
      error instanceof MissingEnvError
        ? `Missing required environment variable: ${error.envName}`
        : "Home events could not load; using the empty event fallback.",
    );
    events = [];
  }
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 md:grid-cols-[1.3fr_1fr] md:py-28">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-line px-4 py-1.5 text-sm text-mute">
            <span className="size-2 rounded-full bg-ggreen" /> Now recruiting
            for the 2026–27 team
          </p>
          <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">
            Code together.
            <br />
            Ship something real.
          </h1>
          <p className="mt-6 max-w-lg text-lg text-mute">
            GDG on Campus DBUU is the student developer community where you
            learn Google technologies by building with your peers.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="rounded-full bg-gblue px-7 py-3 font-medium text-on-blue hover:bg-gblue/90"
            >
              Join the community
            </Link>
            <Link
              href="/events"
              className="rounded-full border border-line px-7 py-3 font-medium hover:bg-wash"
            >
              See upcoming events
            </Link>
          </div>
        </div>
        <div className="flex items-center justify-center rounded-[2.5rem] bg-wash p-10">
          <Brackets className="w-full max-w-sm" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5">
        <div className="grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((p) => (
            <div key={p.t} className="bg-card p-7">
              <span className={`mb-5 block h-1.5 w-10 rounded-full ${p.c}`} />
              <h2 className="text-xl font-semibold">{p.t}</h2>
              <p className="mt-2 text-mute">{p.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-5">
        <div className="flex items-end justify-between">
          <h2 className="text-3xl font-semibold tracking-tight">Coming up</h2>
          <Link href="/events" className="text-gblue hover:underline">
            All events
          </Link>
        </div>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {events.length ? events.map((e) => (
            <li key={e.id} className="flex items-center gap-5 py-5">
              <span
                className={`size-3 shrink-0 rounded-full ${dot[e.color]}`}
              />
              <Link href={e.slug?`/events/${e.slug}`:"/events"} className="flex-1">
                <p className="font-medium">{e.title}</p>
                <p className="text-sm text-mute">{e.place}</p>
              </Link>
              <time className="text-sm text-mute">
                {new Date(e.date).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}
              </time>
            </li>
          )) : <li className="py-8 text-center"><p className="font-medium">No events yet</p><p className="mt-1 text-sm text-mute">Coming soon. Check back for the next GDG on Campus DBUU event.</p></li>}
        </ul>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-5">
        <div className="rounded-[2rem] bg-ink p-10 text-on-ink md:p-14">
          <h2 className="max-w-lg text-3xl font-semibold tracking-tight md:text-4xl">
            Get one email a month with what’s happening.
          </h2>
          <Link
            href="/newsletter"
            className="mt-6 inline-block rounded-full bg-gyellow px-7 py-3 font-medium text-ink hover:bg-gyellow/90"
          >
            Subscribe to the newsletter
          </Link>
        </div>
      </section>
    </>
  );
}
