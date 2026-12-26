import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminFirestore } from "@/lib/auth/server";
import RegistrationsTable from "./_components/RegistrationsTable";
export const dynamic = "force-dynamic";
export default async function RegistrationsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = getAdminFirestore();
  const event = await db.collection("platforms/gdg/events").doc(id).get();
  if (!event.exists) notFound();
  const rows = (await event.ref.collection("registrations").get()).docs.map(
    (doc) => ({
      uid: doc.id,
      ...doc.data(),
      registeredAt: doc.data().registeredAt?.toDate?.().toISOString?.() ?? "",
    }),
  );
  const counts = event.data()?.counts ?? {};
  return (
    <div className="space-y-6">
      <div>
        <Link href={`/admin/events/${id}`} className="text-sm text-gblue">
          ← Event
        </Link>
        <h1 className="mt-3 text-3xl font-semibold">Registrations</h1>
        <p className="mt-1 text-mute">
          {String(event.data()?.title ?? "")} · {Number(counts.registered ?? 0)}{" "}
          registered · {Number(counts.waitlisted ?? 0)} waitlisted ·{" "}
          {Number(counts.attended ?? 0)} attended
        </p>
      </div>
      <RegistrationsTable rows={rows} eventId={id} />
    </div>
  );
}
