"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { collection, doc, getDocs } from "firebase/firestore";
import JSZip from "jszip";
import { jsPDF } from "jspdf";
import Image from "next/image";
import { auth, db } from "@/lib/firebase";
import { uploadToImageKit } from "@/lib/imagekit/upload";
import { renderCertificate } from "@/lib/certificates/render";
import type {
  CertificateTemplate,
  CertificateField,
  CertificateValues,
} from "@/lib/certificates/types";
import { DEFAULT_CERTIFICATE_PUBLIC_FIELDS } from "@/lib/certificates/privacy";
import type { MasterDataItem } from "@/lib/master-data";

type Recipient = {
  name: string;
  email?: string;
  enrollmentNo?: string;
  course?: string;
  uid?: string;
  role?: string;
  year?: string;
  branch?: string;
  achievement?: string;
};
const COLLEGE = "Dev Bhoomi Uttarakhand University";
type EventOption = {
  id: string;
  title: string;
  date: string;
  type?: string;
  venue?: string;
};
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
        branch: row.branch,
        year: row.year,
        achievement: row.achievement,
      };
    })
    .filter((r) => r.name.length > 1);
}
export default function IssueForm({
  eventTypes,
}: {
  eventTypes: MasterDataItem[];
}) {
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [event, setEvent] = useState("");
  const [role, setRole] = useState("Participant");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [issuer, setIssuer] = useState("Chapter Lead");
  const [issuerDesignation, setIssuerDesignation] = useState("Chapter Lead");
  const [eventType, setEventType] = useState(() => eventTypes[0]?.value ?? "");
  const [venue, setVenue] = useState("");
  const [eventId, setEventId] = useState("");
  const [eventOptions, setEventOptions] = useState<EventOption[]>([]);
  const availableEventTypes = [
    ...eventTypes,
    ...[
      ...new Set(
        eventOptions
          .map((option) => option.type)
          .filter((value): value is string => Boolean(value)),
      ),
    ]
      .filter((value) => !eventTypes.some((item) => item.value === value))
      .map((value) => ({ value, label: `${value} · existing` })),
  ];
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
  const [previewPng, setPreviewPng] = useState("");
  const [emailOptIn, setEmailOptIn] = useState(false);
  const [publicDetailsEnabled, setPublicDetailsEnabled] = useState(true);
  const cancelRef = useRef(false);
  useEffect(() => {
    void getDocs(collection(db, "platforms/gdg/certificateTemplates"))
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
    void getDocs(collection(db, "platforms/gdg/users")).then((s) =>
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
    void getDocs(collection(db, "platforms/gdg/events"))
      .then((snapshot) => {
        setEventOptions(
          snapshot.docs
            .map((item) => {
              const data = item.data();
              const startAt = data.startAt as
                | { toDate?: () => Date }
                | undefined;
              const dateValue =
                typeof data.date === "string"
                  ? data.date
                  : (startAt?.toDate?.().toISOString().slice(0, 10) ?? "");
              return {
                id: item.id,
                title: String(data.title ?? ""),
                date: dateValue,
                type: String(data.type ?? data.tag ?? ""),
                venue: String(data.venue ?? data.place ?? ""),
              };
            })
            .filter((item) => item.title),
        );
      })
      .catch(() => undefined);
  }, []);
  const template = templates.find((t) => t.id === templateId);
  const searchValue = typeof search === "string" ? search : "";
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
      `${u.name} ${u.email}`.toLowerCase().includes(searchValue.toLowerCase()),
    )
    .slice(0, 8);
  const previewValues: CertificateValues = useMemo(
    () => ({
      name: people[0]?.name || "Your Name Here",
      college: COLLEGE,
      course: people[0]?.course ?? "Course and branch",
      enrollmentNo: people[0]?.enrollmentNo ?? "",
      event,
      role: people[0]?.role ?? role,
      date,
      issuer,
      certId: `GDG-DBUU-${new Date().getFullYear()}-00001`,
      verifyUrl:
        (typeof window !== "undefined"
          ? window.location.origin
          : "https://gdgdbuu.example") +
        "/verify/sample?k=sample-preview-token-1234567890",
    }),
    [people, event, role, date, issuer],
  );
  useEffect(() => {
    if (!template) {
      setPreviewPng("");
      return;
    }
    let current = true;
    const qrField: CertificateField = {
      id: "preview-verification-qr",
      type: "qr",
      x: 44,
      y: 78,
      w: 12,
      h: 12,
      fontFamily: "Outfit",
      fontSize: 12,
      fontWeight: 500,
      italic: false,
      underline: false,
      color: "#202124",
      align: "center",
      letterSpacing: 0,
      lineHeight: 1,
      textTransform: "none",
      opacity: 1,
      rotation: 0,
      autoFit: true,
      locked: false,
      zIndex: 999,
      qrErrorCorrection: "Q",
      qrForeground: "#202124",
      qrPrintCertId: true,
    };
    const fields = template.fields.some((field) => field.type === "qr")
      ? template.fields
      : [...template.fields, qrField];
    void renderCertificate({ ...template, fields }, previewValues)
      .then((canvas) => {
        if (current) setPreviewPng(canvas.toDataURL("image/png"));
      })
      .catch(() => {
        if (current) setPreviewPng("");
      });
    return () => {
      current = false;
    };
  }, [template, previewValues]);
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
    let emailsSent = 0;
    const emailFailures: string[] = [];
    const failures: string[] = [];
    for (const person of people) {
      if (cancelRef.current) break;
      let certId = "";
      try {
        const issueResponse = await fetch("/api/certificates/issue", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            templateId,
            recipient: { ...person, role: person.role || role },
            event: {
              id: eventId || undefined,
              title: event.trim(),
              date,
              type: eventType,
              venue,
            },
            role: person.role || role,
            issuer: issuer.trim(),
            issuerDesignation: issuerDesignation.trim(),
            achievement: person.achievement ?? "",
            publicFields: publicDetailsEnabled
              ? DEFAULT_CERTIFICATE_PUBLIC_FIELDS
              : [],
            sendEmail: emailOptIn,
          }),
        });
        const issuedRecord = (await issueResponse.json()) as {
          certId?: string;
          verifyUrl?: string;
          fields?: CertificateField[];
          error?: string;
          emailStatus?: "not_requested" | "missing_address" | "sent" | "failed";
          emailError?: string;
        };
        if (
          !issueResponse.ok ||
          !issuedRecord.certId ||
          !issuedRecord.verifyUrl
        )
          throw new Error(issuedRecord.error || "Could not issue certificate.");
        if (issuedRecord.emailStatus === "sent") emailsSent++;
        if (
          issuedRecord.emailStatus === "missing_address" ||
          issuedRecord.emailStatus === "failed"
        ) {
          emailFailures.push(
            `${person.name}: ${issuedRecord.emailStatus === "missing_address" ? "no email address" : issuedRecord.emailError || "email could not be sent"}`,
          );
        }
        certId = issuedRecord.certId;
        const values = {
          ...previewValues,
          name: person.name.trim(),
          course: person.course ?? "",
          enrollmentNo: person.enrollmentNo ?? "",
          role: person.role || role,
          certId,
          verifyUrl: issuedRecord.verifyUrl,
        };
        const renderTemplate = {
          ...template,
          fields: issuedRecord.fields ?? template.fields,
        };
        const canvas = await renderCertificate(renderTemplate, values);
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
        await updateDoc(doc(db, "platforms/gdg/certificates", certId), {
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
      `${issued} issued · ${failed} failed${cancelRef.current ? " · cancelled" : ""}${emailOptIn ? ` · ${emailsSent} emailed${emailFailures.length ? ` · ${emailFailures.length} email failed (${emailFailures.join("; ")})` : ""}` : ""}${failures.length ? ` — ${failures.join("; ")}` : ""}`,
    );
  }
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-7">
      <div aria-hidden="true" className="grid h-1.5 grid-cols-4 overflow-hidden rounded-full"><span className="bg-gblue" /><span className="bg-gred" /><span className="bg-gyellow" /><span className="bg-ggreen" /></div>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-gblue">Certificate studio</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Issue certificates</h1>
        <p className="mt-2 text-sm text-mute">Issue individually or import a recipient list.</p>
      </header>
      <p className="rounded-2xl border border-gyellow/40 bg-gyellow/10 p-4 text-sm text-ink">
        When link visibility is on, a scanned QR can show the recipient name,
        college, course, branch, event, role, achievement, issuer, certificate
        ID, issue date, status, and masked email/enrollment number. Recipients
        can turn this off in Settings.
      </p>
      <label className="flex items-start gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={publicDetailsEnabled}
          onChange={(event) => setPublicDetailsEnabled(event.target.checked)}
          className="mt-1"
        />
        Allow this certificate&apos;s QR link to show the selected public
        details, if the recipient&apos;s privacy setting also allows it.
      </label>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]">
        <div className="space-y-5">
          <fieldset className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5">
            <legend className="px-2 text-lg font-bold text-ink">Event</legend>
          <label className="block text-sm font-medium">
            Template
            <select
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm sm:col-span-2">
              Use event details from an event record
              <select
                value={eventId}
                onChange={(e) => {
                  const selected = eventOptions.find(
                    (item) => item.id === e.target.value,
                  );
                  setEventId(selected?.id ?? "");
                  if (selected) {
                    setEvent(selected.title);
                    setDate(selected.date || date);
                    setEventType(selected.type || eventTypes[0]?.value || "");
                    setVenue(selected.venue || "");
                  }
                }}
                className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
              >
                <option value="">Enter event manually</option>
                {eventOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Event or workshop
              <input
                value={event}
                onChange={(e) => {
                  setEvent(e.target.value);
                  setEventId("");
                }}
                className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
              />
            </label>
            <label className="text-sm">
              Role
              <input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
              />
            </label>
            <label className="text-sm">
              Event type
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
              >
                {availableEventTypes.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Venue
              <input
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
              />
            </label>
            <label className="text-sm">
              Date
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
              />
            </label>
            <label className="text-sm">
              Issuer name
              <input
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
              />
            </label>
            <label className="text-sm">
              Issuer designation
              <input
                value={issuerDesignation}
                onChange={(e) => setIssuerDesignation(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
              />
            </label>
          </div>
          </fieldset>
          <fieldset className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5">
            <legend className="px-2 text-lg font-bold text-ink">Recipients</legend>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={mode === "single"}
              onClick={() => setMode("single")}
              className={`rounded-full border px-4 py-2.5 text-sm font-semibold ${mode === "single" ? "border-gblue bg-gblue text-on-blue" : "border-line text-ink hover:bg-wash"}`}
            >
              Single recipient
            </button>
            <button
              type="button"
              aria-pressed={mode === "multiple"}
              onClick={() => setMode("multiple")}
              className={`rounded-full border px-4 py-2.5 text-sm font-semibold ${mode === "multiple" ? "border-gblue bg-gblue text-on-blue" : "border-line text-ink hover:bg-wash"}`}
            >
              Select members
            </button>
            <button
              type="button"
              aria-pressed={mode === "csv"}
              onClick={() => setMode("csv")}
              className={`rounded-full border px-4 py-2.5 text-sm font-semibold ${mode === "csv" ? "border-gblue bg-gblue text-on-blue" : "border-line text-ink hover:bg-wash"}`}
            >
              Bulk CSV
            </button>
          </div>
          {mode === "single" ? (
            <div>
              <label className="block text-sm">
                Search members or enter a name
                <input
                  value={searchValue}
                  onChange={(e) => {
                    const value = e.currentTarget.value;
                    setSearch(value);
                    setRecipient((p) => ({
                      ...p,
                      name: value,
                      uid: undefined,
                      email: undefined,
                    }));
                  }}
                  placeholder="Start typing a member name"
                  className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
                />
              </label>
              {searchValue && matches.length > 0 && (
                <ul className="mt-1 max-h-40 overflow-auto rounded-xl border border-line bg-card">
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
                  className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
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
                    className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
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
                    className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
                  />
                </label>
                <label className="text-sm">
                  Branch
                  <input
                    value={recipient.branch ?? ""}
                    onChange={(e) =>
                      setRecipient({ ...recipient, branch: e.target.value })
                    }
                    className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
                  />
                </label>
                <label className="text-sm">
                  Year
                  <input
                    type="number"
                    min="1"
                    max="8"
                    value={recipient.year ?? ""}
                    onChange={(e) =>
                      setRecipient({ ...recipient, year: e.target.value })
                    }
                    className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
                  />
                </label>
                <label className="text-sm sm:col-span-2">
                  Achievement
                  <input
                    value={recipient.achievement ?? ""}
                    onChange={(e) =>
                      setRecipient({
                        ...recipient,
                        achievement: e.target.value,
                      })
                    }
                    placeholder="Optional, e.g. 1st place"
                    className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
                  />
                </label>
              </div>
            </div>
          ) : mode === "multiple" ? (
            <div>
              <label className="block text-sm">
                Search members
                <input
                  value={searchValue}
                  onChange={(e) => setSearch(e.currentTarget.value ?? "")}
                  placeholder="Name or email"
                  className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
                />
              </label>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  Filter by year
                  <select
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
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
                    className="mt-1 block w-full rounded-xl border border-line bg-card p-3 text-ink"
                  />
                </label>
              </div>
              <div className="mt-3 max-h-64 overflow-auto rounded-xl border border-line">
                {users
                  .filter(
                    (u) =>
                      `${u.name} ${u.email}`
                        .toLowerCase()
                        .includes(searchValue.toLowerCase()) &&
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
                        className="flex cursor-pointer items-center gap-3 border-b border-line px-3 py-2 text-sm last:border-0 hover:bg-wash"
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
                  className="mt-2 block w-full rounded-xl border border-line bg-card p-3 text-ink"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      const rows = parseCsv(await f.text());
                      setRecipients(rows);
                      setError(
                        rows.length
                          ? ""
                          : "No valid name rows found. Expected columns: name,email,enrollmentNo,course,branch,year,role,achievement.",
                      );
                    }
                  }}
                />
              </label>
              <p className="mt-2 text-xs text-mute">
                Columns: name, email, enrollmentNo, course, role ·{" "}
                {recipients.length} valid rows
              </p>
              <div className="mt-3 max-h-52 overflow-auto rounded-xl border border-line">
                {recipients.map((p, i) => (
                  <div
                    key={`${p.name}-${i}`}
                    className="border-b border-line px-3 py-2 text-sm last:border-0"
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
          </fieldset>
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
              type="button"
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
                className="rounded-full border border-line px-4 py-2 text-sm"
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
        <aside className="h-fit rounded-2xl border border-gblue/25 bg-gblue/5 p-4 sm:p-5 lg:sticky lg:top-5">
          <h2 className="font-bold text-ink">Preview - first recipient</h2>
          {template && (
            <>
              <div
                className="relative mt-3 overflow-hidden rounded-xl bg-white"
                style={{
                  aspectRatio: `${template.width}/${template.height}`,
                  backgroundImage: `url("${template.imageUrl}")`,
                  backgroundSize: "100% 100%",
                }}
              >
                {previewPng ? (
                  <Image
                    unoptimized
                    width={template.width}
                    height={template.height}
                    src={previewPng}
                    alt="Certificate preview with scannable verification QR"
                    className="absolute inset-0 z-[1000] h-full w-full object-fill"
                  />
                ) : (
                  <p
                    role="status"
                    className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-mute"
                  >
                    Rendering preview with a scannable sample QR…
                  </p>
                )}
              </div>
              <a
                href={previewValues.verifyUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block text-sm text-gblue underline"
              >
                Test scan
              </a>
            </>
          )}
          {!template && (
            <p className="mt-3 text-sm text-mute">
              Create a template to see a preview.
            </p>
          )}
          <p className="mt-3 text-xs text-mute">
            {people.length} recipient{people.length === 1 ? "" : "s"} -{" "}
            {event || "Event title"}
          </p>
        </aside>
      </div>
    </main>
  );
}
