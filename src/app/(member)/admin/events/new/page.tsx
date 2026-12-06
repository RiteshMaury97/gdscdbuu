import Link from "next/link";
import EventForm from "../_components/EventForm";
export const metadata = { title: "Create event" };
export default function NewEventPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/events" className="text-sm text-gblue">
          ← Events
        </Link>
        <h1 className="mt-3 text-3xl font-semibold">Create event</h1>
      </div>
      <EventForm />
    </div>
  );
}
