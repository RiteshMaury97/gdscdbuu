"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ImageKitImage from "@/components/ImageKitImage";
import {
  collection,
  getDocs,
  orderBy,
  query,
  doc,
  updateDoc,
  serverTimestamp,
  limit,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import CertificateLinks from "@/components/CertificateLinks";
import { createQrField } from "@/lib/certificates/types";
import { renderCertificateQrPreview } from "@/lib/certificates/render";
import { renderCertificate } from "@/lib/certificates/render";
import { uploadToImageKit } from "@/lib/imagekit/upload";
import AdminGate from "./_components/AdminGate";
import type {
  CertificateTemplate,
  IssuedCertificate,
} from "@/lib/certificates/types";
import { formatDate, formatDateTime } from "@/lib/date";

export default function CertificateAdminPage() {
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [certs, setCerts] = useState<IssuedCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [status, setStatus] = useState("");
  const [scanFilter, setScanFilter] = useState<
    "all" | "scanned" | "never" | "revoked"
  >("all");
  const [scanDetails, setScanDetails] = useState<{
    certId: string;
    rows: {
      id: string;
      result?: string;
      source?: string;
      country?: string;
      ua?: string;
      at?: { toDate?: () => Date };
    }[];
  } | null>(null);
  async function load() {
    try {
      const [ts, cs] = await Promise.all([
        getDocs(
          query(
            collection(db, "platforms/gdg/certificateTemplates"),
            orderBy("updatedAt", "desc"),
          ),
        ),
        getDocs(
          query(
            collection(db, "platforms/gdg/certificates"),
            orderBy("createdAt", "desc"),
          ),
        ),
      ]);
      setTemplates(
        ts.docs.map((d) => ({ id: d.id, ...d.data() }) as CertificateTemplate),
      );
      setCerts(
        cs.docs.map(
          (d) => ({ certId: d.id, ...d.data() }) as IssuedCertificate,
        ),
      );
    } catch {
      setStatus(
        "Could not load certificates. Check the admin Firestore rules.",
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const shown = certs.filter(
    (c) =>
      `${c.recipientName} ${c.event} ${c.date} ${c.certId}`
        .toLowerCase()
        .includes(filter.toLowerCase()) &&
      (scanFilter === "all" ||
        (scanFilter === "scanned" && Number(c.stats?.scans ?? 0) > 0) ||
        (scanFilter === "never" && Number(c.stats?.scans ?? 0) === 0) ||
        (scanFilter === "revoked" && c.status === "revoked")),
  );
  async function revoke(c: IssuedCertificate) {
    if (!confirm(`Revoke ${c.certId}?`)) return;
    try {
      await updateDoc(doc(db, "platforms/gdg/certificates", c.certId), {
        status: "revoked",
        revokedAt: serverTimestamp(),
        revokedBy: auth.currentUser?.uid ?? "",
        revokeReason: "Revoked by a certificate administrator.",
      });
      setStatus(`${c.certId} was revoked.`);
      void load();
    } catch {
      setStatus("Could not revoke certificate.");
    }
  }
  async function viewScans(c: IssuedCertificate) {
    const snapshot = await getDocs(
      query(
        collection(db, "platforms/gdg/certificates", c.certId, "scans"),
        orderBy("at", "desc"),
        limit(20),
      ),
    );
    setScanDetails({
      certId: c.certId,
      rows: snapshot.docs.map((item) => ({ id: item.id, ...item.data() })),
    });
  }
  async function regenerateToken(c: IssuedCertificate) {
    if (
      !confirm(
        `Regenerate the QR token for ${c.certId}? Existing QR codes will stop showing recipient details.`,
      )
    )
      return;
    try {
      const response = await fetch(
        `/api/certificates/${encodeURIComponent(c.certId)}/regenerate-token`,
        { method: "POST" },
      );
      const data = (await response.json()) as {
        verifyUrl?: string;
        error?: string;
      };
      if (!response.ok || !data.verifyUrl)
        throw new Error(data.error || "Could not regenerate token.");
      const qr = createQrField();
      const image = renderCertificateQrPreview(data.verifyUrl, qr, 768);
      const link = document.createElement("a");
      link.href = image;
      link.download = `${c.certId}-verification-qr.png`;
      link.click();
      setStatus(
        `A replacement QR for ${c.certId} was downloaded. Replace the printed QR on the certificate.`,
      );
      void load();
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Could not regenerate token.",
      );
    }
  }
  async function reissue(c: IssuedCertificate) {
    if (
      !confirm(
        `Issue a replacement for ${c.certId}? The current certificate will be revoked and its QR will no longer verify as valid.`,
      )
    )
      return;
    try {
      const record = c.recipient ?? {
        uid: c.recipientUid,
        name: c.recipientName,
        email: c.recipientEmail,
        enrollmentNo: c.enrollmentNo,
        course: c.course,
        college: c.college,
      };
      const response = await fetch("/api/certificates/issue", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          templateId: c.templateId,
          recipient: { ...record, role: c.role, achievement: c.achievement },
          event: {
            ...(c.eventRecord ?? {}),
            title: c.eventRecord?.title ?? c.event,
            date: c.eventRecord?.date ?? c.date,
          },
          role: c.role,
          achievement: c.achievement,
          issuer: c.issuerRecord?.name ?? c.issuer,
          issuerDesignation: c.issuerRecord?.designation,
          supersedes: c.certId,
        }),
      });
      const data = (await response.json()) as {
        certId?: string;
        verifyUrl?: string;
        fields?: import("@/lib/certificates/types").CertificateField[];
        error?: string;
      };
      if (!response.ok || !data.certId || !data.verifyUrl || !data.fields)
        throw new Error(data.error || "Could not issue replacement.");
      const background =
        c.templateSnapshot ??
        templates.find((template) => template.id === c.templateId);
      if (!background)
        throw new Error(
          "Replacement was issued, but the old template background is unavailable. Upload the PNG from the original certificate separately.",
        );
      const template = {
        ...background,
        fields: data.fields,
      } as CertificateTemplate;
      const canvas = await renderCertificate(template, {
        name: record.name,
        college: record.college ?? c.college,
        course: record.course ?? c.course ?? "",
        branch: record.branch ?? "",
        event: c.eventRecord?.title ?? c.event,
        role: c.role,
        date: c.eventRecord?.date ?? c.date,
        issuer: c.issuerRecord?.name ?? c.issuer,
        certId: data.certId,
        verifyUrl: data.verifyUrl,
      });
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (image) =>
            image
              ? resolve(image)
              : reject(new Error("Could not render replacement.")),
          "image/png",
        ),
      );
      const image = await uploadToImageKit(
        new File([blob], `${data.certId}.png`, { type: "image/png" }),
        "/gdg-dbuu/certificate-assets",
        data.certId,
      );
      await updateDoc(doc(db, "platforms/gdg/certificates", data.certId), {
        imageUrl: image.url,
        image,
      });
      setStatus(
        `${data.certId} was issued as a replacement. The previous certificate now links to it.`,
      );
      void load();
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Could not issue replacement.",
      );
      void load();
    }
  }
  function exportCsv() {
    const csv = [
      "certId,name,email,event,date,status",
      ...shown.map((c) =>
        [c.certId, c.recipientName, c.recipientEmail, c.event, c.date, c.status]
          .map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`)
          .join(","),
      ),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "gdg-certificates.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <AdminGate>
      <div className="w-full px-1 py-6 sm:px-2 lg:py-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-gblue">GDG on Campus DBUU</p>
            <h1 className="mt-1 text-3xl font-semibold">Certificate studio</h1>
            <p className="mt-2 text-mute">
              Design templates, issue certificates and check their status.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/admin/certificates/issue"
              className="rounded-full border border-border px-4 py-2 text-sm"
            >
              Issue certificates
            </Link>
            <Link
              href="/admin/certificates/templates/new"
              className="rounded-full bg-gblue px-4 py-2 text-sm font-medium text-on-blue"
            >
              New template
            </Link>
          </div>
        </header>
        {status && (
          <p role="status" className="mt-4 text-sm text-gblue">
            {status}
          </p>
        )}
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Templates</h2>
            <span className="text-sm text-mute">{templates.length} saved</span>
          </div>
          {loading ? (
            <p role="status" className="py-8 text-mute">
              Loading templates…
            </p>
          ) : templates.length ? (
            <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),320px))] gap-4">
              {templates.map((t) => (
                <article
                  key={t.id}
                  className="overflow-hidden rounded-2xl border border-border bg-card"
                >
                  <ImageKitImage
                    unoptimized
                    width={1200}
                    height={900}
                    src={t.imageUrl}
                    alt={`${t.name} template`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold">{t.name}</h3>
                      {t.isDefault && (
                        <span className="rounded-full bg-gyellow/30 px-2 py-1 text-xs">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-mute">
                      {t.fields?.length ?? 0} fields · {t.width} × {t.height}
                    </p>
                    <Link
                      className="mt-3 inline-block text-sm font-medium text-gblue"
                      href={`/admin/certificates/templates/${t.id}`}
                    >
                      Edit template
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-3 rounded-2xl border border-dashed border-border p-8 text-center">
              <p className="text-mute">
                Start with a blank certificate background.
              </p>
              <Link
                href="/admin/certificates/templates/new"
                className="mt-3 inline-block text-gblue"
              >
                Create your first template
              </Link>
            </div>
          )}
        </section>
        <section className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Issued certificates</h2>
            <button
              onClick={exportCsv}
              className="rounded-full border border-border px-4 py-2 text-sm"
            >
              Export CSV
            </button>
          </div>
          <label className="mt-3 block max-w-md text-sm">
            Search by name, event, date or ID
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-border px-3 py-2"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["all", "scanned", "never", "revoked"] as const).map((value) => (
              <button
                type="button"
                key={value}
                aria-pressed={scanFilter === value}
                onClick={() => setScanFilter(value)}
                className={`rounded-full border px-3 py-1 text-xs ${scanFilter === value ? "border-gblue text-gblue" : "border-border text-mute"}`}
              >
                {value === "all"
                  ? "All"
                  : value === "never"
                    ? "Never scanned"
                    : value === "scanned"
                      ? "Scanned"
                      : "Revoked"}
              </button>
            ))}
          </div>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-border">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-wash">
                <tr>
                  {[
                    "Certificate ID",
                    "Recipient",
                    "Event",
                    "Date",
                    "Status",
                    "Scans / last verified",
                    "Actions",
                  ].map((x) => (
                    <th key={x} className="px-4 py-3 font-medium">
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.certId} className="border-t border-border">
                    <td className="px-4 py-3 font-mono text-xs">{c.certId}</td>
                    <td className="px-4 py-3">{c.recipientName}</td>
                    <td className="px-4 py-3">{c.event}</td>
                    <td className="px-4 py-3">{c.date}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          c.status === "valid" ? "text-ggreen" : "text-gred"
                        }
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-mute">
                      {Number(c.stats?.scans ?? 0)} ·{" "}
                      {c.stats?.lastScannedAt &&
                      typeof c.stats.lastScannedAt === "object" &&
                      "toDate" in c.stats.lastScannedAt &&
                      typeof c.stats.lastScannedAt.toDate === "function"
                        ? formatDate(c.stats.lastScannedAt.toDate())
                        : "Never"}
                    </td>
                    <td className="space-x-3 px-4 py-3">
                      <CertificateLinks compact certId={c.certId} />
                      <button
                        onClick={() => void viewScans(c)}
                        className="text-gblue"
                      >
                        Scans
                      </button>
                      {c.status === "valid" && (
                        <button
                          onClick={() => void regenerateToken(c)}
                          className="text-gblue"
                        >
                          Regenerate QR
                        </button>
                      )}
                      {c.status === "valid" && (
                        <button
                          onClick={() => void reissue(c)}
                          className="text-gblue"
                        >
                          Reissue
                        </button>
                      )}
                      {c.status === "valid" && (
                        <button
                          onClick={() => void revoke(c)}
                          className="text-gred"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && !shown.length && (
              <p className="p-6 text-center text-sm text-mute">
                No certificates match this search.
              </p>
            )}
          </div>
          {scanDetails && (
            <section className="mt-4 rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">
                  Scan history · {scanDetails.certId}
                </h3>
                <button
                  onClick={() => setScanDetails(null)}
                  className="text-sm text-gblue"
                >
                  Close
                </button>
              </div>
              {scanDetails.rows.length ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr>
                        <th className="p-2">Time</th>
                        <th className="p-2">Result</th>
                        <th className="p-2">Source</th>
                        <th className="p-2">Country</th>
                        <th className="p-2">Browser</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scanDetails.rows.map((row) => (
                        <tr key={row.id} className="border-t border-border">
                          <td className="p-2">
                            {formatDateTime(row.at?.toDate?.() ?? null)}
                          </td>
                          <td className="p-2">{row.result}</td>
                          <td className="p-2">{row.source}</td>
                          <td className="p-2">{row.country ?? "—"}</td>
                          <td className="p-2">{row.ua ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-2 text-sm text-mute">No scans recorded.</p>
              )}
            </section>
          )}
        </section>
      </div>
    </AdminGate>
  );
}
