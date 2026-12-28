import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getMasterData } from "@/lib/master-data.server";
import EventForm from "../_components/EventForm";
export const metadata = { title: "Create event" };
export default async function NewEventPage() {
  const [eventTypes, eventModes] = await Promise.all([
    getMasterData("event-types"),
    getMasterData("event-modes"),
  ]);
  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-7">
      <div>
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-gblue hover:bg-wash"
        >
          <ArrowLeft aria-hidden="true" className="mr-1 inline size-4" />
          Back to events
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Create event
        </h1>
        <p className="mt-2 text-sm text-mute">
          Add the details, choose a cover, and preview the event card as you
          work.
        </p>
      </div>
      <EventForm
        eventTypes={eventTypes.filter((item) => item.on !== false)}
        eventModes={eventModes.filter((item) => item.on !== false)}
      />
    </div>
  );
}
