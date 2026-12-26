"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import NextImage from "next/image";
import ImageKitImage from "@/components/ImageKitImage";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { jsPDF } from "jspdf";
import { formatDate } from "@/lib/date";
import type { IssuedCertificate } from "@/lib/certificates/types";
import { imageKitMediaUrl } from "@/lib/imagekit/url";
import { createQrField } from "@/lib/certificates/types";
import { renderCertificateQrPreview } from "@/lib/certificates/render";
export default function CertificateView({
  id,
  initialCertificate,
}: {
  id: string;
  initialCertificate?: IssuedCertificate;
}) {
  const [certificate, setCertificate] = useState<IssuedCertificate | null>(
    initialCertificate ?? null,
  );
  const [error, setError] = useState("");
  const [qrImage, setQrImage] = useState("");
  function addToLinkedIn(certificate: IssuedCertificate) {
    const params = new URLSearchParams({
      startTask: "CERTIFICATION_NAME",
      name: certificate.event,
      organizationName: certificate.issuer,
      issueYear: certificate.date.slice(0, 4),
      issueMonth: String(Number(certificate.date.slice(5, 7)) - 1),
      certUrl: window.location.href,
      certId: certificate.certId,
    });
    window.open(
      `https://www.linkedin.com/profile/add?${params.toString()}`,
      "_blank",
      "noopener,noreferrer",
    );
  }
  useEffect(() => {
    if (initialCertificate) {
      setCertificate(initialCertificate);
      return;
    }
    void getDoc(doc(db, "platforms/gdg/certificates", id))
      .then((s) =>
        s.exists()
          ? setCertificate({ certId: s.id, ...s.data() } as IssuedCertificate)
          : setError("This certificate could not be found."),
      )
      .catch(() => setError("This certificate could not be loaded."));
  }, [id, initialCertificate]);
  useEffect(() => {
    if (!certificate?.token) return;
    const url = `${window.location.origin}/verify/${encodeURIComponent(certificate.certId)}?k=${encodeURIComponent(certificate.token)}`;
    try {
      setQrImage(renderCertificateQrPreview(url, createQrField(), 512));
    } catch {
      setQrImage("");
    }
  }, [certificate]);
  function download(format: "png" | "jpg" | "pdf") {
    if (!certificate?.imageUrl) return;
    const source = certificate.image?.filePath
      ? imageKitMediaUrl(certificate.image.filePath)
      : certificate.imageUrl;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      const c = document.createElement("canvas");
      c.width = image.naturalWidth;
      c.height = image.naturalHeight;
      c.getContext("2d")?.drawImage(image, 0, 0);
      if (format === "pdf") {
        const pdf = new jsPDF({
          orientation: c.width > c.height ? "landscape" : "portrait",
          unit: "px",
          format: [c.width, c.height],
        });
        pdf.addImage(c.toDataURL("image/png"), "PNG", 0, 0, c.width, c.height);
        pdf.save(`${certificate.certId}.pdf`);
        return;
      }
      const a = document.createElement("a");
      a.href = format === "jpg" ? c.toDataURL("image/jpeg", 0.94) : source;
      a.download = `${certificate.certId}.${format}`;
      a.click();
    };
    image.src = source;
  }
  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      {!certificate && !error ? (
        <p role="status" className="text-center text-mute">
          Loading certificate…
        </p>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl bg-gred/10 p-6 text-center text-gred"
        >
          {error}
        </div>
      ) : (
        certificate && (
          <>
            <p className="text-center text-sm font-medium text-gblue">
              GDG on Campus DBUU certificate
            </p>
            <h1 className="mt-2 text-center text-3xl font-semibold">
              {certificate.event}
            </h1>
            <p className="mt-2 text-center text-mute">
              Awarded to {certificate.recipientName} on {certificate.date}
            </p>
            {certificate.status === "revoked" && (
              <p
                role="alert"
                className="mt-4 text-center font-medium text-gred"
              >
                This certificate has been revoked.
              </p>
            )}
            {qrImage && (
              <section className="mx-auto mt-5 max-w-xs rounded-2xl border border-border bg-card p-4 text-center">
                <p className="font-medium">Your verification QR code</p>
                <NextImage
                  unoptimized
                  width={320}
                  height={320}
                  src={qrImage}
                  alt="Scannable certificate verification QR code"
                  className="mx-auto mt-2 h-auto w-48"
                />
                <a
                  href={qrImage}
                  download={`${certificate.certId}-qr.png`}
                  className="mt-2 inline-block text-sm text-gblue underline"
                >
                  Download QR
                </a>
                <p className="mt-3 text-xs text-mute">
                  Verified {Number(certificate.stats?.scans ?? 0)} times
                  {certificate.stats?.lastScannedAt &&
                  typeof certificate.stats.lastScannedAt === "object" &&
                  "toDate" in certificate.stats.lastScannedAt &&
                  typeof certificate.stats.lastScannedAt.toDate === "function"
                    ? ` · last checked ${formatDate(certificate.stats.lastScannedAt.toDate())}`
                    : ""}
                </p>
              </section>
            )}
            <div className="mt-7 overflow-hidden rounded-2xl border border-border bg-certificate shadow-sm">
              {certificate.imageUrl ? (
                <ImageKitImage
                  unoptimized
                  width={1600}
                  height={1100}
                  src={certificate.imageUrl}
                  alt={`${certificate.event} certificate awarded to ${certificate.recipientName}`}
                  className="h-auto w-full"
                />
              ) : (
                <div className="p-8 text-center text-mute">
                  The certificate image is being prepared.{" "}
                  <Link
                    href={`/verify/${encodeURIComponent(certificate.certId)}`}
                    className="text-gblue"
                  >
                    Verify certificate
                  </Link>
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                onClick={() => download("png")}
                className="rounded-full bg-gblue px-5 py-2 text-sm font-medium text-on-blue"
              >
                Download PNG
              </button>
              <button
                onClick={() => download("jpg")}
                className="rounded-full border border-border px-5 py-2 text-sm"
              >
                Download JPG
              </button>
              <button
                onClick={() => download("pdf")}
                className="rounded-full border border-border px-5 py-2 text-sm"
              >
                Download PDF
              </button>
              <button
                onClick={() => window.print()}
                className="rounded-full border border-border px-5 py-2 text-sm"
              >
                Print
              </button>
              <button
                type="button"
                onClick={() => addToLinkedIn(certificate)}
                className="rounded-full border border-border px-5 py-2 text-sm"
              >
                Add to LinkedIn
              </button>
            </div>
            <p className="mt-4 text-center text-xs text-mute">
              Certificate ID: {certificate.certId} · Issued by{" "}
              {certificate.issuer} ·{" "}
              <Link
                href={`/verify/${encodeURIComponent(certificate.certId)}`}
                className="text-gblue underline"
              >
                Verify
              </Link>
            </p>
          </>
        )
      )}
    </div>
  );
}
