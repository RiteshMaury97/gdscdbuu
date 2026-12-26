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
    <div className="space-y-6">
      <div>
        <Link href="/admin/events" className="text-sm text-gblue">
          <ArrowLeft aria-hidden="true" className="mr-1 inline size-4" />
          Events
        </Link>
        <h1 className="mt-3 text-3xl font-semibold">Create event</h1>
      </div>
      <EventForm eventTypes={eventTypes} eventModes={eventModes} />
    </div>
  );
}
