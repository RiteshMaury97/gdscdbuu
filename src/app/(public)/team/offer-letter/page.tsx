import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/server";
import DocumentAcceptanceForm from "@/components/DocumentAcceptanceForm";
import OfferLetterDocument from "@/components/OfferLetterDocument";
import { getMemberOfferLetters } from "@/lib/team-documents.server";

export const metadata: Metadata = { title: "My offer letters" };
export const dynamic = "force-dynamic";

export default async function MemberOfferLettersPage() {
  const user = await requireUser();
  const letters = await getMemberOfferLetters(user.uid);
  const current = letters.filter(
    (letter) => letter.status !== "replaced" && letter.status !== "revoked",
  );
  const history = letters.filter(
    (letter) => letter.status === "replaced" || letter.status === "revoked",
  );
  return (
    <main className="mx-auto max-w-4xl space-y-8">
      <header>
        <p className="text-sm font-medium text-gblue">Member documents</p>
        <h1 className="mt-1 text-3xl font-semibold text-ink">Offer letters</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-mute">
          Review the complete issued letter. Acceptance is recorded separately
          with the exact letter version and content hash.
        </p>
      </header>
      {current.length === 0 && (
        <p className="rounded-2xl border border-line bg-card p-6 text-sm text-mute">
          No offer letter has been issued to your account.
        </p>
      )}
      {current.map((letter) => (
        <section key={letter.id} className="space-y-4">
          <OfferLetterDocument
            snapshot={letter.snapshot}
            status={letter.status}
            acceptedAt={letter.acceptedAt}
          />
          {letter.status === "pending" && (
            <DocumentAcceptanceForm
              type="offer-letter"
              documentId={letter.id}
              versionId={String(letter.version)}
              contentHash={letter.contentHash}
              acceptedAt={letter.acceptedAt}
            />
          )}
        </section>
      ))}
      {history.length > 0 && (
        <section className="space-y-4 border-t border-line pt-6">
          <h2 className="text-xl font-semibold text-ink">Previous letters</h2>
          {history.map((letter) => (
            <OfferLetterDocument
              key={letter.id}
              snapshot={letter.snapshot}
              status={letter.status}
              acceptedAt={letter.acceptedAt}
            />
          ))}
        </section>
      )}
    </main>
  );
}
