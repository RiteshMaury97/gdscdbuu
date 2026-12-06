"use client";

import { useMemo, useState } from "react";
import {
  addSubscriber,
  changeSubscriberStatus,
  deleteSubscriber,
  importSubscribers,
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
const statuses = ["all", "active", "pending", "unsubscribed", "bounced"];
const dateLabel = (date: string | null) =>
  date ? new Date(date).toLocaleDateString() : "—";

export function SubscriberAdmin({
  initialRows,
  campaigns,
  stats,
}: {
  initialRows: SubscriberRow[];
  campaigns: Campaign[];
  stats: { sent: number; limit: number };
}) {
  const [rows, setRows] = useState(initialRows);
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
  const [csv, setCsv] = useState("");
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
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }
  function download(data: SubscriberRow[]) {
    const csvText = [
      "email,name,status,source,subscribed_at,last_emailed",
      ...data.map((r) =>
        [
          r.email,
          r.name,
          r.status,
          r.source,
          r.createdAt ?? "",
          r.lastEmailedAt ?? "",
        ]
          .map((v) => `"${v.replaceAll('"', '""')}"`)
          .join(","),
      ),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([csvText], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "gdg-subscribers.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  async function add() {
    await perform(async () => {
      if (!email.trim()) throw new Error("Email is required.");
      const result = await addSubscriber(email, name, consent);
      setNotice(
        result.status === "duplicate"
          ? "This address is already on the list."
          : `Subscriber added as ${result.status}.`,
      );
      setEmail("");
      setName("");
      window.location.reload();
    });
  }
  async function importCsv() {
    await perform(async () => {
      const lines = csv.trim().split(/\r?\n/);
      const rows = lines.slice(1).map((line) => {
        const [e, n = ""] = line.split(",");
        return {
          email: e?.trim().replace(/^"|"$/g, "") ?? "",
          name: n.trim().replace(/^"|"$/g, ""),
        };
      });
      const result = await importSubscribers(rows);
      setNotice(
        `Imported ${result.imported} pending; ${result.invalid} invalid; ${result.duplicate} duplicate. Imported people must confirm by email.`,
      );
      setCsv("");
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
  const card =
    "rounded-2xl border border-[#e4e7eb] bg-white p-5 shadow-[0_4px_20px_rgba(32,33,36,.035)]";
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
            Manage consent, keep the list healthy, and send useful updates to
            the community.
          </p>
        </div>
        <button
          onClick={() => download(filtered)}
          className="rounded-full border border-[#dadce0] px-4 py-2.5 text-sm font-semibold text-ink hover:bg-[#f8f9fa]"
        >
          Export current view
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
            rows.filter(
              (r) =>
                r.createdAt &&
                new Date(r.createdAt).getMonth() === new Date().getMonth() &&
                new Date(r.createdAt).getFullYear() ===
                  new Date().getFullYear(),
            ).length,
          ],
          ["Sent today", `${stats.sent} / ${stats.limit}`],
        ].map(([label, value]) => (
          <div className={card} key={String(label)}>
            <p className="text-xs font-medium text-mute">{label}</p>
            <p className="mt-2 text-2xl font-bold text-ink">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex gap-2 border-b border-[#e4e7eb]">
        {["Subscribers", "Campaigns", "Settings"].map((item) => (
          <button
            key={item}
            onClick={() => setTab(item)}
            className={`border-b-2 px-4 py-3 text-sm font-semibold ${tab === item ? "border-gblue text-gblue" : "border-transparent text-mute hover:text-ink"}`}
          >
            {item}
          </button>
        ))}
      </div>
      {notice && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-[#e8f0fe] px-4 py-3 text-sm text-ink"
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
                className="mt-1.5 w-full rounded-xl border border-[#dadce0] px-3 py-2.5 text-sm text-ink outline-none focus:border-gblue focus:ring-2 focus:ring-gblue/20"
              />
            </label>
            <label className="text-xs font-medium text-mute">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2.5 text-sm text-ink"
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
                className="mt-1.5 w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2.5 text-sm text-ink"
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
                className="mt-1.5 w-full rounded-xl border border-[#dadce0] bg-white px-3 py-2.5 text-sm text-ink"
              >
                {["all", "member", "non-member"].map((s) => (
                  <option key={s} value={s}>
                    {s === "all" ? "Everyone" : s}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#e4e7eb] bg-white">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-[#f8f9fa] text-xs uppercase tracking-wide text-mute">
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
                  <tr key={r.id} className="border-t border-[#eef0f2]">
                    <td className="px-4 py-3 font-medium text-ink">
                      {r.email}
                    </td>
                    <td className="px-4 py-3 text-mute">{r.name || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#f1f3f4] px-2.5 py-1 text-xs capitalize text-ink">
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
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <section className={card}>
              <h2 className="text-lg font-semibold text-ink">Add subscriber</h2>
              <p className="mt-1 text-sm text-mute">
                Only add addresses with permission. Without confirmed consent,
                an opt-in email is sent.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-mute">
                  Email
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm text-ink"
                  />
                </label>
                <label className="text-xs text-mute">
                  Name
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-[#dadce0] px-3 py-2 text-sm text-ink"
                  />
                </label>
              </div>
              <label className="mt-3 flex items-start gap-2 text-xs text-mute">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 accent-[#4285F4]"
                />
                I have documented consent and want to activate this address
                without a confirmation email.
              </label>
              <button
                disabled={busy}
                onClick={add}
                className="mt-4 rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Add subscriber
              </button>
            </section>
            <section className={card}>
              <h2 className="text-lg font-semibold text-ink">Import CSV</h2>
              <p className="mt-1 text-sm text-mute">
                Expected columns: email,name. Valid addresses are added as
                pending; they still need to confirm.
              </p>
              <textarea
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
                placeholder={"email,name\nstudent@example.com,Alex"}
                rows={5}
                className="mt-4 w-full rounded-lg border border-[#dadce0] p-3 font-mono text-xs text-ink"
              />
              <button
                disabled={busy || !csv.trim()}
                onClick={importCsv}
                className="mt-3 rounded-full border border-[#dadce0] px-4 py-2 text-sm font-semibold text-ink disabled:opacity-50"
              >
                Validate and import
              </button>
            </section>
          </div>
        </>
      )}
      {tab === "Campaigns" && (
        <section className={`${card} mt-5`}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-ink">Campaigns</h2>
              <p className="mt-1 text-sm text-mute">
                Drafts and delivery status.
              </p>
            </div>
            <span className="rounded-full bg-[#e8f0fe] px-3 py-1 text-xs font-semibold text-gblue">
              Daily quota {Math.max(0, stats.limit - stats.sent)} remaining
            </span>
          </div>
          <div className="mt-4 divide-y divide-[#eef0f2]">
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
      {tab === "Settings" && (
        <section className={`${card} mt-5`}>
          <h2 className="text-lg font-semibold text-ink">
            Mail delivery settings
          </h2>
          <p className="mt-2 text-sm text-mute">
            Configured through server environment and Firestore mail settings.
            Current daily cap: {stats.limit}; sent today: {stats.sent}.
          </p>
          <div className="mt-4 rounded-xl bg-[#f8f9fa] p-4 text-sm leading-6 text-mute">
            SMTP credentials are server-only. Set GMAIL_USER,
            GMAIL_APP_PASSWORD, NEWSLETTER_SECRET and NEXT_PUBLIC_SITE_URL in
            local and Vercel environments. Use a dedicated club account and only
            send to opted-in subscribers.
          </div>
        </section>
      )}
    </main>
  );
}
