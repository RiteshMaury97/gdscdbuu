import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "My events" };
export default function MyEventsPage() {
  return (
    <section className="rounded-2xl border border-border bg-white p-7">
      <h1 className="text-2xl font-semibold">My events</h1>
      <p className="mt-2 text-mute">
        Events you register for will appear here.
      </p>
      <Link
        href="/events"
        className="mt-5 inline-block text-sm font-medium text-gblue"
      >
        Explore events →
      </Link>
    </section>
  );
}
