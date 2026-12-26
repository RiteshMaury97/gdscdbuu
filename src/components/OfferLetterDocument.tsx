"use client";
import { useState } from "react";
import { jsPDF } from "jspdf";
import ImageKitImage from "@/components/ImageKitImage";
import { imageKitMediaUrl } from "@/lib/imagekit/url";
import type { OfferLetterSnapshot } from "@/lib/team-documents";

async function imageData(
  url: string,
): Promise<{ data: string; format: "PNG" | "JPEG" }> {
  try {
    const filePath = new URL(url).pathname;
    const response = await fetch(imageKitMediaUrl(filePath));
    if (!response.ok) return { data: "", format: "PNG" };
    const blob = await response.blob();
    const data = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    });
    return {
      data,
      format:
        blob.type === "image/jpeg" || blob.type === "image/jpg"
          ? "JPEG"
          : "PNG",
    };
  } catch {
    return { data: "", format: "PNG" };
  }
}

export default function OfferLetterDocument({
  snapshot,
  status,
  acceptedAt,
  showDownload = true,
}: {
  snapshot: OfferLetterSnapshot;
  status: string;
  acceptedAt: string;
  showDownload?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  async function downloadPdf() {
    setBusy(true);
    try {
      const pdf = new jsPDF({ unit: "mm", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 20;
      let y = 20;
      const addText = (value: string, size = 11, bold = false, gap = 6) => {
        const lines = pdf.splitTextToSize(
          value || "",
          pageWidth - margin * 2,
        ) as string[];
        pdf.setFont("helvetica", bold ? "bold" : "normal");
        pdf.setFontSize(size);
        for (const line of lines) {
          if (y > pageHeight - 20) {
            pdf.addPage();
            y = 20;
          }
          pdf.text(line, margin, y);
          y += size * 0.42;
        }
        y += gap;
      };
      if (snapshot.logoUrl) {
        const logo = await imageData(snapshot.logoUrl);
        if (logo.data) {
          pdf.addImage(
            logo.data,
            logo.format,
            margin,
            y,
            35,
            18,
            undefined,
            "FAST",
          );
          y += 23;
        }
      }
      pdf.setTextColor("#1a73e8");
      addText(snapshot.organizationName, 11, true, 2);
      pdf.setTextColor("#202124");
      addText(snapshot.letterTitle, 19, true, 8);
      addText(
        `Offer letter number: ${snapshot.offerLetterNumber}`,
        10,
        true,
        2,
      );
      addText(`Issue date: ${snapshot.issuedAt.slice(0, 10)}`, 10, false, 8);
      addText(`To: ${snapshot.member.name}`, 12, true, 2);
      addText(snapshot.member.email, 10, false, 2);
      addText(`Position: ${snapshot.member.title}`, 10, false, 2);
      addText(
        `Department: ${snapshot.member.department || "Not specified"}`,
        10,
        false,
        8,
      );
      addText(snapshot.introduction, 11, false, 5);
      addText(snapshot.body, 11, false, 7);
      if (snapshot.responsibilities)
        addText(`Responsibilities\n${snapshot.responsibilities}`, 11, false, 7);
      if (snapshot.terms)
        addText(`Terms and conditions\n${snapshot.terms}`, 11, false, 7);
      addText(`Start date: ${snapshot.startDate}`, 10, false, 2);
      if (snapshot.endDate)
        addText(`End date: ${snapshot.endDate}`, 10, false, 6);
      addText(snapshot.closing, 11, false, 8);
      if (snapshot.signatureUrl) {
        const signature = await imageData(snapshot.signatureUrl);
        if (signature.data) {
          if (y > pageHeight - 48) {
            pdf.addPage();
            y = 20;
          }
          pdf.addImage(
            signature.data,
            signature.format,
            margin,
            y,
            40,
            16,
            undefined,
            "FAST",
          );
          y += 19;
        }
      }
      addText(snapshot.signatoryName, 11, true, 2);
      addText(snapshot.signatoryDesignation, 10, false, 3);
      addText(
        status === "accepted" && acceptedAt
          ? `Accepted electronically on ${acceptedAt}.`
          : "Acceptance: pending",
        9,
        false,
        0,
      );
      pdf.save(
        `${snapshot.offerLetterNumber.replace(/[^A-Za-z0-9-]/g, "_")}.pdf`,
      );
    } finally {
      setBusy(false);
    }
  }
  const sections = [
    ["Introduction", snapshot.introduction],
    ["Offer", snapshot.body],
    ["Responsibilities", snapshot.responsibilities],
    ["Terms and conditions", snapshot.terms],
    ["Closing", snapshot.closing],
  ].filter((section) => Boolean(section[1]));
  return (
    <article className="space-y-6 rounded-2xl border border-line bg-card p-5 text-ink sm:p-8">
      {snapshot.logoUrl && (
        <ImageKitImage
          src={snapshot.logoUrl}
          alt={`${snapshot.organizationName} logo`}
          width={160}
          height={64}
          className="h-16 w-auto object-contain"
        />
      )}
      <header className="border-b border-line pb-5">
        <p className="text-sm font-semibold text-gblue">
          {snapshot.organizationName}
        </p>
        <h2 className="mt-2 text-2xl font-semibold">{snapshot.letterTitle}</h2>
        <dl className="mt-4 grid gap-2 text-sm text-mute sm:grid-cols-2">
          <div>
            <dt className="inline font-medium text-ink">Letter number: </dt>
            <dd className="inline">{snapshot.offerLetterNumber}</dd>
          </div>
          <div>
            <dt className="inline font-medium text-ink">Issued: </dt>
            <dd className="inline">{snapshot.issuedAt.slice(0, 10)}</dd>
          </div>
          <div>
            <dt className="inline font-medium text-ink">Status: </dt>
            <dd className="inline capitalize">{status}</dd>
          </div>
          {acceptedAt && (
            <div>
              <dt className="inline font-medium text-ink">Accepted: </dt>
              <dd className="inline">
                {new Date(acceptedAt).toLocaleString("en-IN", {
                  timeZone: "UTC",
                  timeZoneName: "short",
                })}
              </dd>
            </div>
          )}
        </dl>
      </header>
      <section className="space-y-1 text-sm leading-6">
        <p>
          <strong>To:</strong> {snapshot.member.name}
        </p>
        <p>
          <strong>Email:</strong> {snapshot.member.email}
        </p>
        <p>
          <strong>Position:</strong> {snapshot.member.title}
        </p>
        <p>
          <strong>Department:</strong>{" "}
          {snapshot.member.department || "Not specified"}
        </p>
        <p>
          <strong>Start date:</strong> {snapshot.startDate}
        </p>
        {snapshot.endDate && (
          <p>
            <strong>End date:</strong> {snapshot.endDate}
          </p>
        )}
      </section>
      {sections.map(([title, body]) => (
        <section key={title} className="space-y-2">
          <h3 className="text-base font-semibold">{title}</h3>
          <p className="whitespace-pre-wrap text-sm leading-7">{body}</p>
        </section>
      ))}
      <footer className="border-t border-line pt-5">
        {snapshot.signatureUrl && (
          <ImageKitImage
            src={snapshot.signatureUrl}
            alt="Authorized signatory signature image"
            width={160}
            height={64}
            className="mb-3 h-16 w-auto object-contain"
          />
        )}
        <p className="font-semibold">{snapshot.signatoryName}</p>
        <p className="text-sm text-mute">{snapshot.signatoryDesignation}</p>
      </footer>
      {showDownload && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void downloadPdf()}
          className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink disabled:opacity-60"
        >
          {busy ? "Preparing PDF…" : "Download PDF"}
        </button>
      )}
    </article>
  );
}
