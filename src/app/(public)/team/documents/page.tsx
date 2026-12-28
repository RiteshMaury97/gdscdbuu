import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { getPendingMemberDocuments } from "@/lib/team-documents.server";

export const metadata: Metadata = { title: "Required team documents" };
export const dynamic = "force-dynamic";

export default async function MemberDocumentsPage() {
  const user = await requireUser();
  const pending = await getPendingMemberDocuments(user.uid, undefined, false);
  if (user.role === "member" && pending.length === 0) redirect("/dashboard");
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-7">
      <header>
        <p className="text-sm font-medium text-gblue">Member onboarding</p>
        <h1 className="mt-1 text-3xl font-semibold text-ink">
          Required documents
        </h1>
        <p className="mt-2 text-sm leading-6 text-mute">
          Review each current required document and submit your choice. Opening
          or downloading a document does not record acceptance.
        </p>
      </header>
      {pending.length === 0 ? (
        <div className="rounded-2xl border border-line bg-card p-6">
          <p role="status" className="text-sm text-ggreen">
            Your required documents are complete.
          </p>
          <Link
            href="/dashboard"
            className="mt-4 inline-block rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue"
          >
            Continue to dashboard
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {pending.map((document) => {
            return (
              <article
                key={`${document.type}-${document.id}-${document.versionId}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-card p-5"
              >
                <div>
                  <p className="font-semibold text-ink">{document.title}</p>
                  <p className="mt-1 text-sm text-mute">
                    `${document.offerLetterNumber} · acceptance pending`
                  </p>
                </div>
                <Link
                  href="/team/offer-letter"
                  className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue"
                >
                  Review document
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
