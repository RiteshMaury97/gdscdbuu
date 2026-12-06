"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  arrayUnion,
  collection,
  doc,
  getDocs,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import JSZip from "jszip";
import { jsPDF } from "jspdf";
import { auth, db } from "@/lib/firebase";
import { uploadToImageKit } from "@/lib/imagekit/upload";
import { renderCertificate } from "@/lib/certificates/render";
import type {
  CertificateTemplate,
  CertificateValues,
  IssuedCertificate,
} from "@/lib/certificates/types";

type Recipient = {
  name: string;
  email?: string;
  enrollmentNo?: string;
  course?: string;
  uid?: string;
  role?: string;
  year?: string;
  branch?: string;
};
const COLLEGE = "Dev Bhoomi Uttarakhand University";
function parseCsv(text: string): Recipient[] {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const head = lines[0].split(",").map((s) => s.trim().toLowerCase());
  return lines
    .slice(1)
    .map((line) => {
      const cells =
        line
          .match(/(?:^|,)\s*(?:"((?:[^"]|"")*)"|([^,]*))\s*(?=,|$)/g)
          ?.map((s) =>
            s.replace(/^,?\s*"?|"?\s*$/g, "").replaceAll('""', '"'),
          ) ?? line.split(",");
      const row: Record<string, string> = {};
      head.forEach((h, i) => (row[h] = (cells[i] ?? "").trim()));
      return {
        name: row.name ?? "",
        email: row.email,
        enrollmentNo: row.enrollmentno,
        course: row.course,
        role: row.role,
      };
    })
    .filter((r) => r.name.length > 1);
}
export default function IssueForm() {
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [event, setEvent] = useState("");
  const [role, setRole] = useState("Participant");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [issuer, setIssuer] = useState("Chapter Lead");
  const [mode, setMode] = useState<"single" | "multiple" | "csv">("single");
  const [users, setUsers] = useState<Recipient[]>([]);
  const [search, setSearch] = useState("");
  const [recipient, setRecipient] = useState<Recipient>({
    name: "",
    role: "Participant",
  });
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<Recipient[]>([]);
  const [yearFilter, setYearFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [, setCancel] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [emailOptIn, setEmailOptIn] = useState(false);
  const cancelRef = useRef(false);
  useEffect(() => {
    void getDocs(collection(db, "certificateTemplates"))
      .then((s) => {
        const values = s.docs.map(
          (d) => ({ id: d.id, ...d.data() }) as CertificateTemplate,
        );
        setTemplates(values);
        setTemplateId(
          values.find((t) => t.isDefault)?.id ?? values[0]?.id ?? "",
        );
      })
      .catch(() => setError("Templates could not be loaded."));
    void getDocs(collection(db, "users")).then((s) =>
      setUsers(
        s.docs
          .map((d) => ({
            uid: d.id,
            name: String(d.data().displayName ?? ""),
            email: d.data().email as string | undefined,
            enrollmentNo: d.data().enrollmentNo as string | undefined,
            course: d.data().course as string | undefined,
            year: String(d.data().year ?? ""),
            branch: String(d.data().branch ?? ""),
          }))
          .filter((u) => u.name),
      ),
    );
  }, []);
  const template = templates.find((t) => t.id === templateId);
  const people = useMemo(
    () =>
      mode === "csv"
        ? recipients
        : mode === "multiple"
          ? selectedMembers
          : recipient.name
            ? [recipient]
            : [],
    [mode, recipient, recipients, selectedMembers],
  );
  const matches = users
    .filter((u) =>
      `${u.name} ${u.email}`.toLowerCase().includes(search.toLowerCase()),
    )
    .slice(0, 8);
  const previewValues: CertificateValues = {
    name: people[0]?.name || "Your Name Here",
    college: COLLEGE,
    course: people[0]?.course ?? "Course and branch",
    enrollmentNo: people[0]?.enrollmentNo ?? "",
    event,
    role: people[0]?.role ?? role,
    date,
    issuer,
    certId: `GDG-DBUU-${new Date().getFullYear()}-00001`,
    verifyUrl: `${typeof window !== "undefined" ? window.location.origin : ""}/verify/GDG-DBUU-${new Date().getFullYear()}-00001`,
  };
  async function issue() {
    setError("");
    setStatus("");
    if (!template) return setError("Choose a certificate template.");
    if (!event.trim()) return setError("Enter the event or workshop title.");
    if (!people.length) return setError("Add at least one recipient.");
    if (people.some((p) => p.name.trim().length < 2))
      return setError(
        "Every recipient needs a name with at least two characters.",
      );
    const current = auth.currentUser;
    if (!current) return setError("Sign in again before issuing.");
    setBusy(true);
    setCancel(false);
    cancelRef.current = false;
    setCompleted(0);
    const zip = new JSZip();
    let issued = 0;
    let failed = 0;
    const failures: string[] = [];
    for (const person of people) {
      if (cancelRef.current) break;
      let certId = "";
      try {
        const counter = doc(db, "counters", "certificates");
        await runTransaction(db, async (tx) => {
          const counterSnap = await tx.get(counter);
          const next = Number(counterSnap.data()?.lastNumber ?? 0) + 1;
          certId = `GDG-DBUU-${new Date().getFullYear()}-${String(next).padStart(5, "0")}`;
          const certRef = doc(db, "certificates", certId);
          const certificate: IssuedCertificate = {
            certId,
            templateId,
            recipientName: person.name.trim(),
            ...(person.uid ? { recipientUid: person.uid } : {}),
            ...(person.email ? { recipientEmail: person.email } : {}),
            ...(person.enrollmentNo
              ? { enrollmentNo: person.enrollmentNo }
              : {}),
            ...(person.course ? { course: person.course } : {}),
            college: COLLEGE,
            event: event.trim(),
            role: person.role || role,
            date,
            issuer: issuer.trim(),
            status: "valid",
            issuedBy: current.uid,
            createdAt: serverTimestamp(),
          };
          tx.set(counter, { lastNumber: next, updatedAt: serverTimestamp() });
          tx.set(certRef, certificate);
          if (person.uid)
            tx.set(
              doc(db, "users", person.uid),
              {
                certificates: arrayUnion({
                  title: event.trim(),
                  date,
                  url: `/certificates/${encodeURIComponent(certId)}`,
                  certId,
                }),
              },
              { merge: true },
            );
        });
        const values = {
          ...previewValues,
          name: person.name.trim(),
          course: person.course ?? "",
          enrollmentNo: person.enrollmentNo ?? "",
          role: person.role || role,
          certId,
          verifyUrl: `${window.location.origin}/verify/${encodeURIComponent(certId)}`,
        };
        const canvas = await renderCertificate(template, values);
        const pngUrl = canvas.toDataURL("image/png");
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (b) =>
              b
                ? resolve(b)
                : reject(new Error("Could not render certificate image.")),
            "image/png",
          ),
        );
        const pdf = new jsPDF({
          orientation: canvas.width > canvas.height ? "landscape" : "portrait",
          unit: "px",
          format: [canvas.width, canvas.height],
        });
        pdf.addImage(pngUrl, "PNG", 0, 0, canvas.width, canvas.height);
        zip.file(`${certId}.pdf`, pdf.output("blob"));
        const file = new File([blob], `${certId}.png`, { type: "image/png" });
        const image = await uploadToImageKit(
          file,
          "/gdg-dbuu/certificate-assets",
          certId,
        );
        const { updateDoc } = await import("firebase/firestore");
        await updateDoc(doc(db, "certificates", certId), {
          imageUrl: image.url,
          image,
        });
        issued++;
        setCompleted(issued + failed);
      } catch (e) {
        failed++;
        failures.push(
          `${person.name}: ${e instanceof Error ? e.message : "unknown error"}`,
        );
      }
    }
    if (issued > 1) {
      try {
        const result = await zip.generateAsync({ type: "blob" }, (meta) =>
          setCompleted(
            Math.min(people.length, issued + Math.round(meta.percent / 100)),
          ),
        );
        const a = document.createElement("a");
        a.href = URL.createObjectURL(result);
        a.download = `${event.trim().replace(/[^a-z0-9]+/gi, "-")}-certificates.zip`;
        a.click();
        URL.revokeObjectURL(a.href);
      } catch {
        failures.push("Could not prepare the PDF ZIP download.");
      }
    }
    setBusy(false);
    setStatus(
      `${issued} issued · ${failed} failed${cancelRef.current ? " · cancelled" : ""}${emailOptIn ? " · Email delivery is not configured yet" : ""}${failures.length ? ` — ${failures.join("; ")}` : ""}`,
    );
  }
  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-sm font-medium text-gblue">Certificate studio</p>
      <h1 className="mt-1 text-3xl font-semibold">Issue certificates</h1>
      <p className="mt-2 text-mute">
        Issue individually or import a recipient list.
      </p>
      <div className="mt-7 grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5 rounded-2xl border border-border bg-card p-5">
          <label className="block text-sm font-medium">
            Template
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-border p-3"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              Event or workshop
              <input
                value={event}
                onChange={(e) => setEvent(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-border p-3"
              />
            </label>
            <label className="text-sm">
              Role
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-border p-3"
              />
            </label>
            <label className="text-sm">
              Date
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-border p-3"
              />
            </label>
            <label className="text-sm">
              Issuer
              <input
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-border p-3"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setMode("single")}
              className={`rounded-full px-4 py-2 text-sm ${mode === "single" ? "bg-gblue text-on-blue" : "border border-border"}`}
            >
              Single recipient
            </button>
            <button
              onClick={() => setMode("multiple")}
              className={`rounded-full px-4 py-2 text-sm ${mode === "multiple" ? "bg-gblue text-on-blue" : "border border-border"}`}
            >
              Select members
            </button>
            <button
              onClick={() => setMode("csv")}
              className={`rounded-full px-4 py-2 text-sm ${mode === "csv" ? "bg-gblue text-on-blue" : "border border-border"}`}
            >
              Bulk CSV
            </button>
          </div>
          {mode === "single" ? (
            <div>
              <label className="block text-sm">
                Search members or enter a name
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setRecipient((p) => ({
                      ...p,
                      name: e.target.value,
                      uid: undefined,
                      email: undefined,
                    }));
                  }}
                  placeholder="Start typing a member name"
                  className="mt-1 block w-full rounded-xl border border-border p-3"
                />
              </label>
              {search && matches.length > 0 && (
                <ul className="mt-1 max-h-40 overflow-auto rounded-xl border border-border bg-card">
                  {matches.map((u) => (
                    <li key={u.uid}>
                      <button
                        onClick={() => {
                          setRecipient(u);
                          setSearch(u.name);
                        }}
                        className="w-full px-3 py-2 text-left text-sm hover:bg-wash"
                      >
                        {u.name}
                        <span className="ml-2 text-mute">{u.email}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <label className="mt-3 block text-sm">
                Recipient name
                <input
                  value={recipient.name}
                  onChange={(e) =>
                    setRecipient({ ...recipient, name: e.target.value })
                  }
                  className="mt-1 block w-full rounded-xl border border-border p-3"
                />
              </label>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  Email
                  <input
                    type="email"
                    value={recipient.email ?? ""}
                    onChange={(e) =>
                      setRecipient({
                        ...recipient,
                        email: e.target.value,
                        uid: undefined,
                      })
                    }
                    className="mt-1 block w-full rounded-xl border border-border p-3"
                  />
                </label>
                <label className="text-sm">
                  Enrollment number
                  <input
                    value={recipient.enrollmentNo ?? ""}
                    onChange={(e) =>
                      setRecipient({
                        ...recipient,
                        enrollmentNo: e.target.value,
                      })
                    }
                    className="mt-1 block w-full rounded-xl border border-border p-3"
                  />
                </label>
              </div>
            </div>
          ) : mode === "multiple" ? (
            <div>
              <label className="block text-sm">
                Search members
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Name or email"
                  className="mt-1 block w-full rounded-xl border border-border p-3"
                />
              </label>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  Filter by year
                  <select
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-border p-3"
                  >
                    <option value="">All years</option>
                    {[1, 2, 3, 4].map((y) => (
                      <option key={y}>{y}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm">
                  Filter by branch
                  <input
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    placeholder="Any branch"
                    className="mt-1 block w-full rounded-xl border border-border p-3"
                  />
                </label>
              </div>
              <div className="mt-3 max-h-64 overflow-auto rounded-xl border border-border">
                {users
                  .filter(
                    (u) =>
                      `${u.name} ${u.email}`
                        .toLowerCase()
                        .includes(search.toLowerCase()) &&
                      (!yearFilter || u.year === yearFilter) &&
                      (!branchFilter ||
                        u.branch
                          ?.toLowerCase()
                          .includes(branchFilter.toLowerCase())),
                  )
                  .map((u) => {
                    const checked = selectedMembers.some(
                      (member) => member.uid === u.uid,
                    );
                    return (
                      <label
                        key={u.uid}
                        className="flex cursor-pointer items-center gap-3 border-b border-border px-3 py-2 text-sm last:border-0 hover:bg-wash"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedMembers((items) =>
                              e.target.checked
                                ? [...items, u]
                                : items.filter(
                                    (member) => member.uid !== u.uid,
                                  ),
                            )
                          }
                        />
                        <span>
                          {u.name}
                          <span className="ml-2 text-xs text-mute">
                            {u.email} {u.year && `· Year ${u.year}`}{" "}
                            {u.branch && `· ${u.branch}`}
                          </span>
                        </span>
                      </label>
                    );
                  })}
              </div>
              <p className="mt-2 text-xs text-mute">
                {selectedMembers.length} selected
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-sm">
                Recipient CSV (.csv)
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="mt-2 block w-full rounded-xl border border-border p-3"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const rows = parseCsv(await f.text());
                      setRecipients(rows);
                      setError(
                        rows.length
                          ? ""
                          : "No valid name rows found. Expected columns: name,email,enrollmentNo,course,role.",
                      );
                    }
                  }}
                />
              </label>
              <p className="mt-2 text-xs text-mute">
                Columns: name, email, enrollmentNo, course, role ·{" "}
                {recipients.length} valid rows
              </p>
              <div className="mt-3 max-h-52 overflow-auto rounded-xl border border-border">
                {recipients.map((p, i) => (
                  <div
                    key={`${p.name}-${i}`}
                    className="border-b border-border px-3 py-2 text-sm last:border-0"
                  >
                    {p.name}
                    <span className="ml-2 text-mute">
                      {p.email || "No email"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={emailOptIn}
              onChange={(e) => setEmailOptIn(e.target.checked)}
              className="mt-1"
            />
            <span>
              Send certificate links by email (email delivery must be configured
              on the server)
            </span>
          </label>
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-gred/10 p-3 text-sm text-gred"
            >
              {error}
            </p>
          )}
          {status && (
            <p
              role="status"
              className="rounded-xl bg-ggreen/10 p-3 text-sm text-ggreen"
            >
              {status}
            </p>
          )}
          <div className="flex gap-2">
            <button
              disabled={busy}
              onClick={() => void issue()}
              className="rounded-full bg-gblue px-5 py-2.5 text-sm font-medium text-on-blue disabled:opacity-50"
            >
              {busy ? "Issuing…" : "Issue certificates"}
            </button>
            {busy && (
              <button
                onClick={() => {
                  cancelRef.current = true;
                  setCancel(true);
                }}
                className="rounded-full border border-border px-4 py-2 text-sm"
              >
                Cancel after current certificate
              </button>
            )}
          </div>
          {busy && (
            <div>
              <div className="h-2 overflow-hidden rounded-full bg-wash">
                <div
                  className="h-full rounded-full bg-gblue transition-all"
                  style={{
                    width: `${Math.round((completed / Math.max(people.length, 1)) * 100)}%`,
                  }}
                />
              </div>
              <p role="status" className="mt-1 text-xs text-mute">
                Completed {completed} of {people.length} queued…
              </p>
            </div>
          )}
        </div>
        <aside className="h-fit rounded-2xl border border-border bg-wash p-4">
          <h2 className="font-semibold">Preview · first recipient</h2>
          {template && (
            <div
              className="relative mt-3 overflow-hidden rounded-xl bg-certificate"
              style={{
                aspectRatio: `${template.width}/${template.height}`,
                backgroundImage: `url("${template.imageUrl}")`,
                backgroundSize: "100% 100%",
              }}
            >
              {template.fields.map(
                (f) =>
                  f.type === "text" && (
                    <span
                      key={f.id}
                      className="absolute flex items-center overflow-hidden"
                      style={{
                        left: `${f.x}%`,
                        top: `${f.y}%`,
                        width: `${f.w}%`,
                        height: `${f.h}%`,
                        fontSize: `clamp(8px, ${(f.fontSize / template.width) * 100}cqw, 64px)`,
                        fontFamily: f.fontFamily,
                        color: f.color,
                        fontWeight: f.fontWeight,
                        textAlign: f.align,
                        justifyContent:
                          f.align === "left"
                            ? "flex-start"
                            : f.align === "right"
                              ? "flex-end"
                              : "center",
                        transform: `rotate(${f.rotation}deg)`,
                        opacity: f.opacity,
                      }}
                    >
                      {(f.token ?? "").replace(
                        /\{\{\s*([\w]+)\s*\}\}/g,
                        (_, k: string) => previewValues[k] ?? "",
                      )}
                    </span>
                  ),
              )}
            </div>
          )}
          {!template && (
            <p className="mt-3 text-sm text-mute">
              Create a template to see a preview.
            </p>
          )}
          <p className="mt-3 text-xs text-mute">
            {people.length} recipient{people.length === 1 ? "" : "s"} ·{" "}
            {event || "Event title"}
          </p>
        </aside>
      </div>
    </div>
  );
}
