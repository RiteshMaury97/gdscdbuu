import Link from "next/link";
import { redirect } from "next/navigation";
import { isSuperadmin } from "@/lib/admin-access";
import { requireRole } from "@/lib/auth/server";
import {
  getDocumentTrackingData,
  getLegalDocumentAdminData,
} from "@/lib/team-documents.server";
import LegalDocumentManager from "./_components/LegalDocumentManager";

export const metadata = { title: "Legal documents and consent" };
export const dynamic = "force-dynamic";

export default async function AdminDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) return null;
  if (!isSuperadmin(actor.uid)) redirect("/forbidden");
  const { cursor } = await searchParams;
  const [documents, data] = await Promise.all([
    getLegalDocumentAdminData(),
    getDocumentTrackingData(cursor),
  ]);
  return (
    <main className="w-full max-w-none space-y-7 px-4 py-8 sm:px-7 2xl:px-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gblue">
          Administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">
          Legal documents and consent
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-mute">
          Draft, publish, version, and archive the required policy documents.
          Published wording is stored as an immutable snapshot.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Members complete on this page",
            value: data.totals.completeMembers,
            accent: "border-t-ggreen",
          },
          {
            label: "Pending privacy on this page",
            value: data.totals.pendingPrivacy,
            accent: "border-t-gblue",
          },
          {
            label: "Pending terms on this page",
            value: data.totals.pendingTerms,
            accent: "border-t-gyellow",
          },
          {
            label: "Pending offer acceptance on this page",
            value: data.totals.pendingOfferAcceptances,
            accent: "border-t-gred",
          },
        ].map(({ label, value, accent }) => (
          <div
            key={label}
            className={`rounded-2xl border border-line border-t-4 bg-card p-4 ${accent}`}
          >
            <p className="text-sm text-mute">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-ink">{value}</p>
          </div>
        ))}
      </div>
      <LegalDocumentManager
        initialDocuments={documents}
        tracking={data.tracking}
      />
      <div className="flex flex-wrap gap-2">
        {cursor && (
          <Link
            href="/admin/documents"
            className="rounded-full border border-line px-4 py-2 text-sm"
          >
            First 50 members
          </Link>
        )}
        {data.nextCursor && (
          <Link
            href={`/admin/documents?cursor=${encodeURIComponent(data.nextCursor)}`}
            className="rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
          >
            Next 50 members
          </Link>
        )}
      </div>
    </main>
  );
}
