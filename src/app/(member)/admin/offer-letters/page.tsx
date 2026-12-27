import { redirect } from "next/navigation";
import { isSuperadmin } from "@/lib/admin-access";
import { requireRole } from "@/lib/auth/server";
import {
  getOfferLetterCandidates,
  getOfferLetterTemplates,
  getDocumentTrackingData,
} from "@/lib/team-documents.server";
import OfferLetterManager from "./_components/OfferLetterManager";

export const metadata = { title: "Offer letters" };
export const dynamic = "force-dynamic";

export default async function AdminOfferLettersPage() {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) return null;
  if (!isSuperadmin(actor.uid)) redirect("/forbidden");
  const [templates, candidates, tracking] = await Promise.all([
    getOfferLetterTemplates(),
    getOfferLetterCandidates(),
    getDocumentTrackingData(),
  ]);
  return (
    <main className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-7">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gblue">
          Administration
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Offer letters</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-mute">
          Create versioned templates, preview a member-specific offer, and issue
          or replace letters. Account and verified email details are checked
          again when issuing.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Issued", tracking.totals.issued],
          ["Awaiting acceptance", tracking.totals.pendingOffers],
          ["Accepted", tracking.totals.acceptedOffers],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-line bg-card p-4"
          >
            <p className="text-sm text-mute">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-ink">{value}</p>
          </div>
        ))}
      </div>
      <OfferLetterManager
        initialTemplates={templates}
        candidates={candidates}
        initialLetters={tracking.letters}
      />
    </main>
  );
}
