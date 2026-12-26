import type { Metadata } from "next";
import Link from "next/link";
import ImageKitImage from "@/components/ImageKitImage";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";
import type { IssuedCertificate } from "@/lib/certificates/types";

export const metadata: Metadata = { title: "My certificates" };

function issuedDate(value: unknown, fallback: string) {
  const date = (value as { toDate?: () => Date } | undefined)?.toDate?.();
  return date
    ? date.toLocaleDateString("en-IN", { dateStyle: "medium" })
    : fallback;
}

export default async function MyCertificatesPage() {
  const user = await requireUser();
  const snapshot = await getAdminFirestore()
    .collection("platforms/gdg/certificates")
    .where("recipientUid", "==", user.uid)
    .get();
  const certificates = snapshot.docs
    .map(
      (doc) =>
        ({
          ...doc.data(),
          certId: doc.id,
        }) as IssuedCertificate,
    )
    .sort((a, b) => {
      const dateValue = (value: unknown) => {
        const timestamp = value as
          | { toMillis?: () => number; toDate?: () => Date }
          | undefined;
        return timestamp?.toMillis?.() ?? timestamp?.toDate?.().getTime() ?? 0;
      };
      return dateValue(b.createdAt) - dateValue(a.createdAt);
    });
  const eventCount = new Set(certificates.map((cert) => cert.event)).size;
  const latest = certificates[0];
  const revoked = certificates.filter(
    (cert) => cert.status === "revoked",
  ).length;

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 tabIndex={-1} className="text-3xl font-semibold text-ink">
        My certificates
      </h1>
      <p className="mt-2 text-mute">
        Download, share and verify the certificates you have earned.
      </p>

      {certificates.length ? (
        <>
          <dl className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Total certificates", String(certificates.length)],
              ["Events", String(eventCount)],
              [
                "Latest issued",
                latest ? issuedDate(latest.createdAt, latest.date) : "—",
              ],
              ...(revoked ? [["Revoked", String(revoked)]] : []),
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl border border-border bg-card p-4"
              >
                <dt className="text-sm text-mute">{label}</dt>
                <dd className="mt-1 font-semibold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <label className="flex-1 text-sm font-medium">
              Search certificates
              <input
                aria-label="Search by event or certificate ID"
                placeholder="Event or certificate ID"
                className="mt-1 w-full rounded-xl border border-border px-3 py-2"
              />
            </label>
            <label className="text-sm font-medium">
              Sort
              <select className="mt-1 block w-full rounded-xl border border-border bg-card px-3 py-2">
                <option>Newest first</option>
                <option>Oldest first</option>
                <option>Event name</option>
              </select>
            </label>
          </div>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {certificates.map((cert) => (
              <li
                key={cert.certId}
                className={`overflow-hidden rounded-2xl border border-border bg-card ${cert.status === "revoked" ? "opacity-60" : ""}`}
              >
                {cert.imageUrl ? (
                  <ImageKitImage
                    src={cert.imageUrl}
                    alt={`Certificate for ${cert.event}, issued ${cert.date}`}
                    width={1200}
                    height={850}
                    unoptimized
                    className="aspect-[1.4] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[1.4] items-center justify-center bg-wash text-sm text-mute">
                    Certificate preview
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-ink">{cert.event}</h2>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs ${cert.status === "revoked" ? "bg-gred/10 text-gred" : "bg-ggreen/10 text-ggreen"}`}
                    >
                      {cert.status === "revoked" ? "Revoked" : "Valid"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-mute">
                    {cert.role} · {cert.date}
                  </p>
                  <p className="mt-2 break-all text-xs text-mute">
                    {cert.certId}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3 text-sm font-medium">
                    <Link
                      className="text-gblue"
                      href={`/my-certificates/${encodeURIComponent(cert.certId)}`}
                    >
                      View
                    </Link>
                    <Link
                      className="text-gblue"
                      href={`/certificates/${encodeURIComponent(cert.certId)}`}
                    >
                      Public page
                    </Link>
                    <Link
                      className="text-gblue"
                      target="_blank"
                      href={`/verify/${encodeURIComponent(cert.certId)}`}
                    >
                      Verify
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="mt-7 rounded-2xl border border-border bg-card p-7">
          <h2 className="font-semibold text-ink">No certificate present</h2>
          <p className="mt-2 font-medium text-ink">
            Your certificates will appear here when they are issued.
          </p>
          <p className="mt-2 text-sm text-mute">
            Attend an event and your certificate will show up here after the
            organisers issue it.
          </p>
          <Link
            href="/events"
            className="mt-5 inline-flex rounded-full bg-gblue px-5 py-2.5 text-sm font-medium text-on-blue"
          >
            Browse upcoming events
          </Link>
        </div>
      )}
    </section>
  );
}
