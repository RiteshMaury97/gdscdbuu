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
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import CertificateLinks from "@/components/CertificateLinks";
import AdminGate from "./_components/AdminGate";
import type {
  CertificateTemplate,
  IssuedCertificate,
} from "@/lib/certificates/types";

export default function CertificateAdminPage() {
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [certs, setCerts] = useState<IssuedCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [status, setStatus] = useState("");
  async function load() {
    try {
      const [ts, cs] = await Promise.all([
        getDocs(
          query(
            collection(db, "certificateTemplates"),
            orderBy("updatedAt", "desc"),
          ),
        ),
        getDocs(
          query(collection(db, "certificates"), orderBy("createdAt", "desc")),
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
  const shown = certs.filter((c) =>
    `${c.recipientName} ${c.event} ${c.date} ${c.certId}`
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  async function revoke(c: IssuedCertificate) {
    if (!confirm(`Revoke ${c.certId}?`)) return;
    try {
      await updateDoc(doc(db, "certificates", c.certId), { status: "revoked" });
      setStatus(`${c.certId} was revoked.`);
      void load();
    } catch {
      setStatus("Could not revoke certificate.");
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
      <div className="mx-auto max-w-6xl px-5 py-10">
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
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                    <td className="space-x-3 px-4 py-3">
                      <CertificateLinks compact certId={c.certId} />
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
        </section>
      </div>
    </AdminGate>
  );
}
