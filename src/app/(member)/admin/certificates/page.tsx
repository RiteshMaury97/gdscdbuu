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
  const [certFilter, setCertFilter] = useState<
    "all" | "valid" | "revoked" | "scanned" | "never"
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
      (certFilter === "all" ||
        (certFilter === "valid" && c.status === "valid") ||
        (certFilter === "revoked" && c.status === "revoked") ||
        (certFilter === "scanned" && Number(c.stats?.scans ?? 0) > 0) ||
        (certFilter === "never" && Number(c.stats?.scans ?? 0) === 0)),
  );
  const filterCounts = {
    all: certs.length,
    valid: certs.filter((cert) => cert.status === "valid").length,
    revoked: certs.filter((cert) => cert.status === "revoked").length,
    scanned: certs.filter((cert) => Number(cert.stats?.scans ?? 0) > 0).length,
    never: certs.filter((cert) => Number(cert.stats?.scans ?? 0) === 0).length,
  };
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
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-7">
        <div aria-hidden="true" className="grid h-1.5 grid-cols-4 overflow-hidden rounded-full"><span className="bg-gblue" /><span className="bg-gred" /><span className="bg-gyellow" /><span className="bg-ggreen" /></div>
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-gblue">GDG on Campus DBUU</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Certificate studio</h1>
            <p className="mt-2 text-sm text-mute">
              Design templates, issue certificates and check their status.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/admin/certificates/issue"
              className="rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
            >
              Issue certificates
            </Link>
            <Link
              href="/admin/certificates/templates/new"
              className="rounded-full bg-gblue px-4 py-2.5 text-sm font-semibold text-on-blue"
            >
              New template
            </Link>
          </div>
        </header>
        {status && (
          <p role="status" className="mt-4 rounded-xl bg-gblue/10 px-4 py-3 text-sm text-ink">
            {status}
          </p>
        )}
        <section className="rounded-2xl border border-gblue/25 bg-gblue/5 p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-ink">Templates</h2>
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
                  className="overflow-hidden rounded-2xl border border-line bg-card"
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
            <div className="mt-3 rounded-2xl border border-dashed border-line p-8 text-center">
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
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-ink">Issued certificates</h2>
              <p className="mt-1 text-sm text-mute">Review status, verification activity and certificate actions.</p>
            </div>
            <button onClick={exportCsv} className="rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-wash">
              Export CSV
            </button>
          </div>
          <label className="block max-w-xl text-sm font-medium text-ink">
            Search by name, event, date or ID
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search certificates" className="mt-1.5 block w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-ink outline-none placeholder:text-mute focus-visible:ring-2 focus-visible:ring-gblue" />
          </label>
          <div className="flex flex-wrap gap-2">
            {(["all", "valid", "revoked", "scanned", "never"] as const).map((value) => (
              <button type="button" key={value} aria-pressed={certFilter === value} onClick={() => setCertFilter(value)} className={`rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${certFilter === value ? "border-gblue bg-gblue/10 text-gblue" : "border-line bg-card text-mute hover:bg-wash"}`}>
                {value === "all" ? "All (" + filterCounts.all + ")" : value === "valid" ? "Valid (" + filterCounts.valid + ")" : value === "revoked" ? "Revoked (" + filterCounts.revoked + ")" : value === "scanned" ? "Scanned (" + filterCounts.scanned + ")" : "Never scanned (" + filterCounts.never + ")"}
              </button>
            ))}
          </div>
          <div className="grid gap-3">
            {shown.map((c) => (
              <article key={c.certId} className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-base font-bold text-ink">{c.recipientName}</h3>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.status === "valid" ? "bg-ggreen/10 text-ggreen" : "bg-gred/10 text-gred"}`}>{c.status === "valid" ? "Valid" : "Revoked"}</span>
                    </div>
                    <p className="mt-1 break-all text-sm text-mute">{c.recipientEmail || "Email not recorded"}</p>
                    <p className="mt-2 text-sm font-medium text-ink">{c.event}</p>
                    <p className="mt-1 font-mono text-xs text-mute">{c.certId}</p>
                  </div>
                  <div className="text-left text-sm text-mute sm:text-right">
                    <p>{c.date || "Date not recorded"}</p>
                    <p className="mt-1">{Number(c.stats?.scans ?? 0)} verifications</p>
                    <p className="mt-1">Last verified: {c.stats?.lastScannedAt && typeof c.stats.lastScannedAt === "object" && "toDate" in c.stats.lastScannedAt && typeof c.stats.lastScannedAt.toDate === "function" ? formatDate(c.stats.lastScannedAt.toDate()) : "Never"}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                  <Link href={`/certificates/${encodeURIComponent(c.certId)}`} className="rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-ink hover:bg-wash">View certificate</Link>
                  <Link href={`/verify/${encodeURIComponent(c.certId)}`} target="_blank" rel="noreferrer" className="rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-ink hover:bg-wash">Open verification</Link>
                  <button type="button" onClick={() => void viewScans(c)} className="rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-ink hover:bg-wash">Scan history</button>
                  {c.status === "valid" && <button type="button" onClick={() => void regenerateToken(c)} className="rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-ink hover:bg-wash">Regenerate QR</button>}
                  {c.status === "valid" && <button type="button" onClick={() => void reissue(c)} className="rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-ink hover:bg-wash">Reissue</button>}
                  {c.status === "valid" && <button type="button" onClick={() => void revoke(c)} className="rounded-full border border-gred/50 px-3.5 py-2 text-sm font-semibold text-gred hover:bg-gred/10">Revoke</button>}
                </div>
              </article>
            ))}
            {!loading && !shown.length && <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-mute">No certificates match this search.</p>}
            {loading && <p role="status" className="rounded-2xl border border-line p-8 text-center text-sm text-mute">Loading certificates</p>}
          </div>
          {scanDetails && (
            <section className="mt-4 rounded-2xl border border-line bg-card p-4">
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
                        <tr key={row.id} className="border-t border-line">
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
      </main>
    </AdminGate>
  );
}
