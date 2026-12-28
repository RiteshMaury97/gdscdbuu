"use client";

import { useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { formatDate } from "@/lib/date";
import {
  spreadsheetCellForExport,
  subscriberImportLimits,
  validateSubscriberSheetShape,
} from "@/lib/subscriber-spreadsheet";
import {
  addSubscriber,
  changeSubscriberStatus,
  deleteSubscriber,
  importSubscribers,
  saveEmailTemplate,
  type EmailTemplateInput,
} from "../actions";

export type SubscriberRow = {
  id: string;
  email: string;
  name: string;
  status: string;
  source: string;
  uid: string;
  createdAt: string | null;
  lastEmailedAt: string | null;
};
type Campaign = {
  id: string;
  subject: string;
  status: string;
  recipients: number;
  sent: number;
  failed: number;
};
type EmailTemplate = EmailTemplateInput & { id: string };
type EmailTemplateDraft = Omit<EmailTemplateInput, "name">;
type ImportRow = { email: string; name: string };

const statuses = ["all", "active", "pending", "unsubscribed", "bounced"];
const starterTemplates: Record<string, EmailTemplateDraft> = {
  "Event invite": {
    subject: "You’re invited: our next GDG meetup",
    heading: "Join us on campus",
    body: "Hi {{name}},\n\nWe’re hosting a meetup on [date] at [venue]. Come learn, build and meet other developers.",
    buttonText: "Register now",
    buttonLink: "",
    headerColor: "#1a73e8",
  },
  Workshop: {
    subject: "Hands-on workshop: [topic]",
    heading: "Bring your laptop",
    body: "Hi {{name}},\n\nIn this workshop you’ll build [project] step by step. Seats are limited.",
    buttonText: "Save my seat",
    buttonLink: "",
    headerColor: "#188038",
  },
  Newsletter: {
    subject: "This month at GDG DBUU",
    heading: "What’s new this month",
    body: "Hi {{name}},\n\n• Highlight one\n• Highlight two\n• Coming up next",
    buttonText: "Read more",
    buttonLink: "",
    headerColor: "#d93025",
  },
  "Certificate ready": {
    subject: "Your certificate is ready",
    heading: "Well done!",
    body: "Hi {{name}},\n\nThanks for taking part in [event]. Your certificate is ready to download.",
    buttonText: "Get certificate",
    buttonLink: "",
    headerColor: "#8a5a00",
  },
};
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const dateLabel = (date: string | null) => formatDate(date);
const fieldClass =
  "mt-1.5 block w-full rounded-xl border border-line bg-card px-3 py-2.5 text-sm text-ink outline-none focus:border-gblue focus:ring-2 focus:ring-gblue/20";
const cardClass = "rounded-2xl border border-line bg-card p-5 shadow-sm";

export function SubscriberAdmin({
  initialRows,
  campaigns,
  templates: initialTemplates,
  stats,
}: {
  initialRows: SubscriberRow[];
  campaigns: Campaign[];
  templates: EmailTemplate[];
  stats: { sent: number; limit: number };
}) {
  const [rows, setRows] = useState(initialRows);
  const [templates, setTemplates] = useState(initialTemplates);
  const [tab, setTab] = useState("Subscribers");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [source, setSource] = useState("all");
  const [member, setMember] = useState("all");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [previewRows, setPreviewRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [skipped, setSkipped] = useState(0);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<EmailTemplateDraft>(
    starterTemplates["Event invite"],
  );
  const [templateName, setTemplateName] = useState("");

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          `${r.email} ${r.name}`.toLowerCase().includes(query.toLowerCase()) &&
          (status === "all" || r.status === status) &&
          (source === "all" || r.source === source) &&
          (member === "all" || !!r.uid === (member === "member")),
      ),
    [rows, query, status, source, member],
  );
  const counts = useMemo(
    () =>
      Object.fromEntries(
        statuses
          .slice(1)
          .map((s) => [s, rows.filter((r) => r.status === s).length]),
      ),
    [rows],
  );

  async function perform(fn: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await fn();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setBusy(false);
    }
  }

  function downloadExcel() {
    const data = filtered.map((row) => ({
      Email: spreadsheetCellForExport(row.email),
      Name: spreadsheetCellForExport(row.name),
      Status: spreadsheetCellForExport(row.status),
      Source: spreadsheetCellForExport(row.source),
      Subscribed: spreadsheetCellForExport(row.createdAt ?? ""),
      "Last emailed": spreadsheetCellForExport(row.lastEmailedAt ?? ""),
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(data),
      "Subscribers",
    );
    XLSX.writeFile(workbook, "gdg-subscribers.xlsx");
  }

  async function inspectFile(file?: File) {
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (!extension || !["xlsx", "xls", "csv"].includes(extension)) {
      setNotice("Choose an .xlsx, .xls or .csv file.");
      return;
    }
    if (file.size > subscriberImportLimits.bytes) {
      setNotice("Choose a file smaller than 2 MB.");
      return;
    }
    setNotice("");
    setFileName(file.name);
    setPreviewRows([]);
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), {
        type: "array",
        sheetRows: 1002,
        bookSheets: true,
      });
      if (workbook.SheetNames.length > subscriberImportLimits.sheets)
        throw new Error("The workbook has too many worksheets.");
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!firstSheet) throw new Error("The workbook has no worksheets.");
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, {
        header: 1,
        raw: false,
        defval: "",
      });
      if (
        !validateSubscriberSheetShape(
          matrix.length,
          matrix.map((row) => row.length),
        )
      )
        throw new Error("Use at most 1,000 rows and 20 columns.");
      if (matrix[0]?.some((value) => typeof value !== "string"))
        throw new Error("Column headers must be plain text.");
      const header = (matrix[0] ?? []).map((value) =>
        (value as string).trim().toLowerCase(),
      );
      const emailColumn = header.indexOf("email");
      const nameColumn = header.indexOf("name");
      if (emailColumn < 0)
        throw new Error('The first sheet needs an "email" column.');
      if (new Set(header).size !== header.length)
        throw new Error("Column headers must be unique.");
      const seen = new Set<string>();
      const ready: ImportRow[] = [];
      let skippedCount = 0;
      const existing = new Set(
        rows.map((row) => row.email.trim().toLowerCase()),
      );
      for (const values of matrix.slice(1)) {
        const cells = values as unknown[];
        if (cells.some((cell) => cell !== "" && typeof cell !== "string")) {
          skippedCount++;
          continue;
        }
        const address = String(cells[emailColumn] ?? "")
          .trim()
          .toLowerCase();
        const personName =
          nameColumn < 0 ? "" : String(cells[nameColumn] ?? "").trim();
        if (!address && !personName) continue;
        if (
          !emailPattern.test(address) ||
          address.length > 320 ||
          personName.length > 80 ||
          /[\r\n\0]/.test(address) ||
          existing.has(address) ||
          seen.has(address)
        ) {
          skippedCount++;
          continue;
        }
        seen.add(address);
        ready.push({ email: address, name: personName.slice(0, 80) });
      }
      setPreviewRows(ready);
      setSkipped(skippedCount);
      setNotice(
        `${ready.length} valid row${ready.length === 1 ? "" : "s"} ready to import; ${skippedCount} invalid or duplicate ${skippedCount === 1 ? "row" : "rows"} skipped.`,
      );
    } catch (error) {
      setPreviewRows([]);
      setSkipped(0);
      setNotice(
        error instanceof Error
          ? error.message
          : "That file could not be read. Save it as .xlsx or .csv and try again.",
      );
    }
  }

  async function add() {
    await perform(async () => {
      if (!email.trim()) throw new Error("Email is required.");
      const result = await addSubscriber(email, name, consent);
      setEmail("");
      setName("");
      setNotice(
        result.status === "duplicate"
          ? "This address is already on the list."
          : `Subscriber added as ${result.status}.`,
      );
      window.location.reload();
    });
  }

  async function importFileRows() {
    await perform(async () => {
      const result = await importSubscribers(previewRows);
      setPreviewRows([]);
      setFileName("");
      setSkipped(0);
      if (fileRef.current) fileRef.current.value = "";
      setNotice(
        `Imported ${result.imported} as pending; ${result.invalid} invalid and ${result.duplicate} duplicate ${result.duplicate === 1 ? "address" : "addresses"} skipped. Confirmation email sent where needed.`,
      );
      window.location.reload();
    });
  }

  async function update(id: string, next: "active" | "unsubscribed") {
    await perform(async () => {
      if (
        next === "active" &&
        !window.confirm(
          "Admin override: activate this subscriber without a fresh confirmation?",
        )
      )
        return;
      await changeSubscriberStatus(id, next);
      setRows((all) =>
        all.map((r) => (r.id === id ? { ...r, status: next } : r)),
      );
    });
  }

  async function remove(id: string) {
    if (!window.confirm("Permanently delete this subscriber record?")) return;
    await perform(async () => {
      await deleteSubscriber(id);
      setRows((all) => all.filter((r) => r.id !== id));
    });
  }

  async function saveTemplate() {
    await perform(async () => {
      if (!templateName.trim())
        throw new Error("Give your template a name first.");
      const template = await saveEmailTemplate({
        ...draft,
        name: templateName.trim(),
      });
      setTemplates((all) => [template, ...all]);
      setTemplateName("");
      setNotice(`“${template.name}” was saved and is ready to use.`);
    });
  }

  function setDraftField<K extends keyof EmailTemplateDraft>(
    field: K,
    value: EmailTemplateDraft[K],
  ) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  const tabs = ["Subscribers", "Import Excel", "Email designer", "Campaigns"];
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-7 lg:py-10">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-[.18em] text-gblue">
            Community communications
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Subscribers
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-mute">
            Manage consent, keep the list healthy, and prepare updates for the
            community.
          </p>
        </div>
        <button
          onClick={downloadExcel}
          className="rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
        >
          Export filtered list to Excel
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {[
          ["Active", counts.active],
          ["Pending", counts.pending],
          ["Unsubscribed", counts.unsubscribed],
          ["Bounced", counts.bounced],
          [
            "New this month",
            rows.filter((r) => {
              if (!r.createdAt) return false;
              const date = new Date(r.createdAt);
              const now = new Date();
              return (
                date.getMonth() === now.getMonth() &&
                date.getFullYear() === now.getFullYear()
              );
            }).length,
          ],
          ["Sent today", `${stats.sent} / ${stats.limit}`],
        ].map(([label, value]) => (
          <div className={cardClass} key={String(label)}>
            <p className="text-xs font-medium text-mute">{label}</p>
            <p className="mt-2 text-2xl font-bold text-ink">{value}</p>
          </div>
        ))}
      </div>

      <div
        role="tablist"
        aria-label="Subscriber tools"
        className="mt-8 flex flex-wrap gap-2 border-b border-line"
      >
        {tabs.map((item) => (
          <button
            key={item}
            role="tab"
            aria-selected={tab === item}
            onClick={() => setTab(item)}
            className={`border-b-2 px-3 py-3 text-sm font-semibold sm:px-4 ${tab === item ? "border-gblue text-gblue" : "border-transparent text-mute hover:text-ink"}`}
          >
            {item}
          </button>
        ))}
      </div>
      {notice && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-gblue/10 px-4 py-3 text-sm text-ink"
        >
          {notice}
        </p>
      )}

      {tab === "Subscribers" && (
        <>
          <div className="mt-5 grid gap-3 md:grid-cols-[minmax(220px,1fr)_160px_160px_160px]">
            <label className="text-xs font-medium text-mute">
              Search subscribers
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Email or name"
                className={fieldClass}
              />
            </label>
            <label className="text-xs font-medium text-mute">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className={fieldClass}
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {s[0].toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-mute">
              Source
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className={fieldClass}
              >
                {["all", "website", "member", "import", "manual"].map((s) => (
                  <option key={s} value={s}>
                    {s[0].toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-mute">
              Membership
              <select
                value={member}
                onChange={(e) => setMember(e.target.value)}
                className={fieldClass}
              >
                {["all", "member", "non-member"].map((s) => (
                  <option key={s} value={s}>
                    {s === "all" ? "Everyone" : s}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-card">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-wash text-xs uppercase tracking-wide text-mute">
                <tr>
                  {[
                    "Email",
                    "Name",
                    "Status",
                    "Source",
                    "Subscribed",
                    "Last emailed",
                    "Member",
                    "Actions",
                  ].map((v) => (
                    <th key={v} className="px-4 py-3 font-semibold">
                      {v}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="px-4 py-3 font-medium text-ink">
                      {r.email}
                    </td>
                    <td className="px-4 py-3 text-mute">{r.name || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-muted px-2.5 py-1 text-xs capitalize text-ink">
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 capitalize text-mute">
                      {r.source}
                    </td>
                    <td className="px-4 py-3 text-mute">
                      {dateLabel(r.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-mute">
                      {dateLabel(r.lastEmailedAt)}
                    </td>
                    <td className="px-4 py-3">
                      {r.uid ? (
                        <a
                          className="text-gblue underline"
                          href={`/admin/members?uid=${encodeURIComponent(r.uid)}`}
                        >
                          View member
                        </a>
                      ) : (
                        <span className="text-mute">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          disabled={busy || r.status === "unsubscribed"}
                          onClick={() => update(r.id, "unsubscribed")}
                          className="text-xs font-semibold text-mute disabled:opacity-40"
                        >
                          Unsubscribe
                        </button>
                        <button
                          disabled={busy || r.status === "active"}
                          onClick={() => update(r.id, "active")}
                          className="text-xs font-semibold text-gblue disabled:opacity-40"
                        >
                          Resubscribe
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => remove(r.id)}
                          className="text-xs font-semibold text-gred"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="px-6 py-12 text-center text-sm text-mute">
                No subscribers match these filters.
              </div>
            )}
          </div>
          <p className="mt-2 text-xs text-mute">
            Showing up to 500 most recently stored records.
          </p>
          <section className={`${cardClass} mt-5`}>
            <h2 className="text-lg font-semibold text-ink">Add subscriber</h2>
            <p className="mt-1 text-sm text-mute">
              Only add addresses with permission. Without confirmed consent, an
              opt-in email is sent.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-mute">
                Email
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="text-xs text-mute">
                Name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={fieldClass}
                />
              </label>
            </div>
            <label className="mt-3 flex items-start gap-2 text-xs text-mute">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-gblue"
              />
              I have documented consent and want to activate this address
              without a confirmation email.
            </label>
            <button
              disabled={busy}
              onClick={add}
              className="mt-4 rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue disabled:opacity-50"
            >
              Add subscriber
            </button>
          </section>
        </>
      )}

      {tab === "Import Excel" && (
        <section className={`${cardClass} mt-5`}>
          <h2 className="text-lg font-semibold text-ink">
            Upload an Excel or CSV file
          </h2>
          <p className="mt-1 text-sm text-mute">
            Use the first worksheet with an <strong>email</strong> column. A{" "}
            <strong>name</strong> column is optional. Imported people stay
            pending until they confirm by email.
          </p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void inspectFile(event.dataTransfer.files[0]);
            }}
            className={`mt-5 flex min-h-36 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-7 text-center transition-colors ${dragging ? "border-gblue bg-gblue/5" : "border-line hover:border-gblue"}`}
          >
            <span className="font-semibold text-ink">
              {fileName || "Drop your file here, or choose a file"}
            </span>
            <span className="mt-1 text-sm text-mute">
              .xlsx, .xls or .csv · up to 10 MB
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="sr-only"
            onChange={(event) => void inspectFile(event.target.files?.[0])}
            aria-label="Choose an Excel or CSV file"
          />
          {previewRows.length > 0 && (
            <>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-ink">
                  Preview · {previewRows.length} valid rows
                </h3>
                <span className="text-xs text-mute">
                  {skipped} invalid or duplicate skipped
                </span>
              </div>
              <div className="mt-3 max-h-80 overflow-auto rounded-xl border border-line">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-wash text-xs text-mute">
                    <tr>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Name</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.slice(0, 100).map((row, index) => (
                      <tr
                        key={`${row.email}-${index}`}
                        className="border-t border-line"
                      >
                        <td className="px-3 py-2">{row.email}</td>
                        <td className="px-3 py-2 text-mute">
                          {row.name || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {previewRows.length > 100 && (
                <p className="mt-2 text-xs text-mute">
                  Showing the first 100 rows; all {previewRows.length} valid
                  rows will be imported.
                </p>
              )}
              <button
                disabled={busy}
                onClick={importFileRows}
                className="mt-4 rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-50"
              >
                Import {previewRows.length} as pending
              </button>
            </>
          )}
        </section>
      )}

      {tab === "Email designer" && (
        <section className="mt-5">
          <p className="mb-3 text-sm text-mute">
            Start with a ready-made template, then edit the copy and preview it.{" "}
            <code className="rounded bg-wash px-1">{"{{name}}"}</code> is
            replaced with the subscriber’s name.
          </p>
          <div className="mb-4 flex flex-wrap gap-2">
            {Object.entries(starterTemplates).map(([label, template]) => (
              <button
                key={label}
                onClick={() => setDraft(template)}
                className="rounded-full border border-line px-3 py-2 text-xs font-semibold text-ink hover:bg-wash"
              >
                {label}
              </button>
            ))}
            {templates.map((template) => (
              <button
                key={template.id}
                onClick={() => setDraft(template)}
                className="rounded-full border border-gblue/40 bg-gblue/5 px-3 py-2 text-xs font-semibold text-gblue"
              >
                {template.name}
              </button>
            ))}
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div className={cardClass}>
              <label className="mb-3 block text-xs font-medium text-mute">
                Subject
                <input
                  value={draft.subject}
                  onChange={(e) => setDraftField("subject", e.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="mb-3 block text-xs font-medium text-mute">
                Heading
                <input
                  value={draft.heading}
                  onChange={(e) => setDraftField("heading", e.target.value)}
                  className={fieldClass}
                />
              </label>
              <label className="mb-3 block text-xs font-medium text-mute">
                Message
                <textarea
                  rows={7}
                  value={draft.body}
                  onChange={(e) => setDraftField("body", e.target.value)}
                  className={fieldClass}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-mute">
                  Button text
                  <input
                    value={draft.buttonText}
                    onChange={(e) =>
                      setDraftField("buttonText", e.target.value)
                    }
                    className={fieldClass}
                  />
                </label>
                <label className="block text-xs font-medium text-mute">
                  Button link
                  <input
                    type="url"
                    value={draft.buttonLink}
                    onChange={(e) =>
                      setDraftField("buttonLink", e.target.value)
                    }
                    placeholder="https://…"
                    className={fieldClass}
                  />
                </label>
              </div>
              <label className="mt-3 block text-xs font-medium text-mute">
                Header colour
                <input
                  type="color"
                  value={draft.headerColor}
                  onChange={(e) => setDraftField("headerColor", e.target.value)}
                  className="mt-1.5 block h-11 w-20 cursor-pointer rounded-lg border border-line bg-card p-1"
                />
              </label>
              <div className="mt-4 border-t border-line pt-4">
                <label className="block text-xs font-medium text-mute">
                  Save as your template
                  <input
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="Template name"
                    className={fieldClass}
                  />
                </label>
                <button
                  disabled={busy}
                  onClick={saveTemplate}
                  className="mt-3 rounded-full bg-gblue px-4 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-50"
                >
                  Save template
                </button>
              </div>
            </div>
            <article className="overflow-hidden rounded-2xl border border-line bg-white text-[#202124] shadow-sm">
              <header
                className="px-6 py-5 text-xl font-bold text-white"
                style={{ backgroundColor: draft.headerColor }}
              >
                {draft.heading || "Your heading"}
              </header>
              <div className="whitespace-pre-wrap break-words px-6 py-5 text-sm leading-7">
                {draft.body.replaceAll("{{name}}", rows[0]?.name || "there")}
              </div>
              {draft.buttonText && (
                <div className="px-6 pb-6">
                  {draft.buttonLink.startsWith("https://") ? (
                    <a
                      href={draft.buttonLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block rounded-lg px-4 py-2.5 text-sm font-semibold text-white"
                      style={{ backgroundColor: draft.headerColor }}
                    >
                      {draft.buttonText}
                    </a>
                  ) : (
                    <span
                      className="inline-block rounded-lg px-4 py-2.5 text-sm font-semibold text-white"
                      style={{ backgroundColor: draft.headerColor }}
                    >
                      {draft.buttonText}
                    </span>
                  )}
                </div>
              )}
              <div className="border-t border-[#dadce0] px-6 py-4 text-xs text-[#5f6368]">
                GDG on Campus DBUU · You’re receiving community updates.
              </div>
            </article>
          </div>
        </section>
      )}

      {tab === "Campaigns" && (
        <section className={`${cardClass} mt-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-ink">Campaigns</h2>
              <p className="mt-1 text-sm text-mute">
                Drafts and delivery status.
              </p>
            </div>
            <span className="rounded-full bg-gblue/10 px-3 py-1 text-xs font-semibold text-gblue">
              Daily quota {Math.max(0, stats.limit - stats.sent)} remaining
            </span>
          </div>
          <div className="mt-4 divide-y divide-line">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <p className="font-semibold text-ink">{c.subject}</p>
                  <p className="mt-1 text-xs capitalize text-mute">
                    {c.status} · {c.sent}/{c.recipients} sent · {c.failed}{" "}
                    failed
                  </p>
                </div>
                <span className="text-xs text-mute">{c.id.slice(0, 8)}</span>
              </div>
            ))}
            {campaigns.length === 0 && (
              <p className="py-8 text-center text-sm text-mute">
                No campaigns yet. Campaign composer setup is required before
                sending.
              </p>
            )}
          </div>
          <p className="mt-3 text-xs text-mute">
            Campaign scheduling and batch delivery are not enabled in this
            workspace yet.
          </p>
        </section>
      )}
    </main>
  );
}
