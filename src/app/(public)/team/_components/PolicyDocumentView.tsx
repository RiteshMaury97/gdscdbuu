import DocumentAcceptanceForm from "@/components/DocumentAcceptanceForm";
import { sanitizeLegalHtml } from "@/lib/legal-document-html";
import type { PublishedLegalDocument } from "@/lib/team-documents";

export default function PolicyDocumentView({
  document,
  acceptedAt,
}: {
  document: PublishedLegalDocument | null;
  acceptedAt: string;
}) {
  if (!document)
    return (
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-10 sm:px-7">
        <p className="text-sm font-medium text-gblue">GDG on Campus DBUU</p>
        <h1 className="text-3xl font-semibold text-ink">
          Document not published
        </h1>
        <p className="leading-7 text-mute">
          A reviewed version has not been published yet. Please contact the
          chapter administrator if you need this document.
        </p>
      </main>
    );
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-7">
      <header>
        <p className="text-sm font-medium text-gblue">GDG on Campus DBUU</p>
        <h1 className="mt-1 text-3xl font-semibold text-ink">
          {document.title}
        </h1>
        <p className="mt-2 text-sm text-mute">
          Version {document.version} · Effective {document.effectiveDate}
        </p>
      </header>
      <div className="space-y-7 rounded-2xl border border-line bg-card p-5 sm:p-8">
        {document.sections.map((section, index) => (
          <section key={`${index}-${section.title}`} className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">{section.title}</h2>
            <div
              className="legal-document-content text-sm leading-7 text-mute"
              dangerouslySetInnerHTML={{
                __html: sanitizeLegalHtml(section.body),
              }}
            />
          </section>
        ))}
      </div>
      {document.required && (
        <DocumentAcceptanceForm
          type="legal"
          documentId={document.id}
          versionId={document.publishedVersionId}
          contentHash={document.contentHash}
          acceptedAt={acceptedAt}
        />
      )}
    </main>
  );
}
