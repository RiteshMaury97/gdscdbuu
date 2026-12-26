import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";
import CertificateView from "@/app/(public)/certificates/[id]/CertificateView";
import type { IssuedCertificate } from "@/lib/certificates/types";

export const metadata: Metadata = { title: "Certificate details" };

function serializeFirestoreValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(serializeFirestoreValue);
  if (value && typeof value === "object") {
    const timestamp = value as { toDate?: () => Date };
    if (typeof timestamp.toDate === "function")
      return timestamp.toDate().toISOString();
    if (value instanceof Date) return value.toISOString();
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        serializeFirestoreValue(item),
      ]),
    );
  }
  return value;
}

export default async function MyCertificatePage({
  params,
}: {
  params: Promise<{ certId: string }>;
}) {
  const [{ certId }, user] = await Promise.all([params, requireUser()]);
  const certificate = await getAdminFirestore()
    .doc(`platforms/gdg/certificates/${certId}`)
    .get();
  if (!certificate.exists) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-border bg-card p-8 sm:p-12">
          <h1 className="text-2xl font-semibold text-ink">
            No certificate present
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-mute">
            We couldn’t find a certificate with this ID. If you attended an
            event, the organisers may not have issued your certificate yet.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/my-certificates"
              className="rounded-full border border-border px-5 py-2.5 text-sm font-medium"
            >
              Back to my certificates
            </Link>
            <Link
              href="/events"
              className="rounded-full bg-gblue px-5 py-2.5 text-sm font-medium text-on-blue"
            >
              Browse events
            </Link>
          </div>
        </div>
      </section>
    );
  }
  const data = certificate.data() ?? {};
  if (data.recipientUid !== user.uid) notFound();
  const memberCertificate = serializeFirestoreValue(data) as Record<
    string,
    unknown
  >;
  delete memberCertificate.issuedBy;
  return (
    <CertificateView
      id={certId}
      initialCertificate={
        {
          ...memberCertificate,
          certId: certificate.id,
        } as IssuedCertificate
      }
    />
  );
}
