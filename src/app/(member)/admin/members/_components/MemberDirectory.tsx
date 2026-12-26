"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import ImageKitImage from "@/components/ImageKitImage";
import { formatDate } from "@/lib/date";
import {
  addMemberNote,
  deleteMember,
  updateMemberRole,
  updateMemberStatus,
} from "../actions";

export type AdminMember = {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  enrollmentNo: string;
  course: string;
  branch: string;
  year: number;
  role: string;
  status: string;
  events: number;
  joinedAt: string | null;
  lastActiveAt: string | null;
  complete: boolean;
  newsletter: boolean;
};
const date = (value: string | null) => formatDate(value);
export function MemberDirectory({
  initialMembers,
  actor,
}: {
  initialMembers: AdminMember[];
  actor: { uid: string; role: string };
}) {
  const [members, setMembers] = useState(initialMembers);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [course, setCourse] = useState("all");
  const [branch, setBranch] = useState("all");
  const [year, setYear] = useState("all");
  const [completeness, setCompleteness] = useState("all");
  const [newsletter, setNewsletter] = useState("all");
  const [joinedFrom, setJoinedFrom] = useState("");
  const [joinedTo, setJoinedTo] = useState("");
  const [sort, setSort] = useState("name");
  const [shortcut, setShortcut] = useState("all");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [quick, setQuick] = useState<AdminMember | null>(null);
  const [note, setNote] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminMember | null>(null);
  const [typedEmail, setTypedEmail] = useState("");
  const [bulkRole, setBulkRole] = useState("member");
  const courses = [
    ...new Set(members.map((m) => m.course).filter(Boolean)),
  ].sort();
  const branches = [...new Set(members.map((m) => m.branch).filter(Boolean))].sort();
  const filtered = useMemo(
    () =>
      members
        .filter(
          (m) =>
            `${m.name} ${m.email} ${m.enrollmentNo}`
              .toLowerCase()
              .includes(search.toLowerCase()) &&
            (role === "all" || m.role === role) &&
            (status === "all" || m.status === status) &&
            (course === "all" || m.course === course) &&
            (branch === "all" || m.branch === branch) &&
            (year === "all" || String(m.year) === year) &&
            (completeness === "all" || (completeness === "complete") === m.complete) &&
            (newsletter === "all" || m.newsletter === (newsletter === "subscribed")) &&
            (!joinedFrom || (!!m.joinedAt && m.joinedAt >= joinedFrom)) &&
            (!joinedTo || (!!m.joinedAt && m.joinedAt.slice(0,10) <= joinedTo)) &&
            (shortcut === "all" ||
              (shortcut === "incomplete" && !m.complete) ||
              (shortcut === "new" &&
                !!m.joinedAt &&
                Date.now() - new Date(m.joinedAt).getTime() < 7 * 86400000) ||
              (shortcut === "suspended" && m.status === "suspended") ||
              (shortcut === "no-events" && m.events === 0)),
        )
        .sort((a, b) =>
          sort === "joined"
            ? new Date(b.joinedAt ?? 0).getTime() -
              new Date(a.joinedAt ?? 0).getTime()
            : sort === "active"
              ? new Date(b.lastActiveAt ?? 0).getTime() -
                new Date(a.lastActiveAt ?? 0).getTime()
              : sort === "events"
                ? b.events - a.events
                : a.name.localeCompare(b.name),
        ),
    [members, search, role, status, course, branch, year, completeness, newsletter, joinedFrom, joinedTo, shortcut, sort],
  );
  const totals = {
    total: members.length,
    fresh: members.filter(
      (m) =>
        m.joinedAt &&
        new Date(m.joinedAt).getMonth() === new Date().getMonth() &&
        new Date(m.joinedAt).getFullYear() === new Date().getFullYear(),
    ).length,
    core: members.filter((m) => m.role === "core").length,
    incomplete: members.filter((m) => !m.complete).length,
    suspended: members.filter((m) => m.status === "suspended").length,
  };
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }
  function exportCsv(data: AdminMember[]) {
    const content = [
      "name,email,enrollmentNo,course,branch,year,role,status,eventsAttended,joinedAt",
      ...data.map((m) =>
        [
          m.name,
          m.email,
          m.enrollmentNo,
          m.course,
          m.branch,
          m.year,
          m.role,
          m.status,
          m.events,
          m.joinedAt ?? "",
        ]
          .map((v) => `"${String(v).replaceAll('"', '""')}"`)
          .join(","),
      ),
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "gdg-members.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  async function changeRole(member: AdminMember, next: string) {
    if (!window.confirm(`Change ${member.name}'s role to ${next}?`)) return;
    await action(async () => {
      const result = await updateMemberRole(member.uid, next);
      setMembers((all) =>
        all.map((m) =>
          m.uid === member.uid ? { ...m, role: result.role } : m,
        ),
      );
      setNotice(`${member.name}'s role is now ${next}.`);
    });
  }
  async function suspend(member: AdminMember) {
    const reason = window.prompt(
      `Suspend ${member.name}? Add an optional reason:`,
      "",
    );
    if (reason === null) return;
    if (
      !window.confirm(
        `Suspend ${member.name}? They will lose access to the member area.`,
      )
    )
      return;
    await action(async () => {
      const result = await updateMemberStatus(member.uid, "suspended", reason);
      setMembers((all) =>
        all.map((m) =>
          m.uid === member.uid ? { ...m, status: result.status } : m,
        ),
      );
    });
  }
  async function reactivate(member: AdminMember) {
    await action(async () => {
      await updateMemberStatus(member.uid, "active");
      setMembers((all) =>
        all.map((m) => (m.uid === member.uid ? { ...m, status: "active" } : m)),
      );
    });
  }
  const card =
    "rounded-2xl border border-line bg-card p-5 shadow-sm";
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-gblue">
            Chapter administration
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Members
          </h1>
          <p className="mt-2 text-sm text-mute">
            Find members, review profiles and keep roles and access current.
          </p>
        </div>
      <Link href="/admin/members/team" className="rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-ink hover:bg-wash">Manage public team</Link>
      <button
          onClick={() => exportCsv(filtered)}
          className="rounded-full border border-border px-4 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
        >
          Export filtered CSV
        </button>
      </div>
      <div className="mt-7 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {[
          ["Total members", totals.total],
          ["New this month", totals.fresh],
          ["Core team", totals.core],
          ["Incomplete profiles", totals.incomplete],
          ["Suspended", totals.suspended],
        ].map(([label, value]) => (
          <div key={String(label)} className={card}>
            <p className="text-xs text-mute">{label}</p>
            <p className="mt-2 text-2xl font-bold text-ink">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {[
          ["all", "All members"],
          ["incomplete", "Incomplete"],
          ["new", "New this week"],
          ["suspended", "Suspended"],
          ["no-events", "No events attended"],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setShortcut(key)}
            className={`rounded-full px-3 py-2 text-xs font-semibold ${shortcut === key ? "bg-ink text-on-ink" : "border border-border text-mute hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {notice && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-gblue/10 p-3 text-sm text-ink"
        >
          {notice}
        </p>
      )}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <label className="text-xs text-mute lg:col-span-2">
          Search
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, email or enrollment number"
            className="mt-1.5 w-full rounded-xl border border-border px-3 py-2.5 text-sm text-ink outline-none focus:border-gblue"
          />
        </label>
        {([
          { label: "Role", value: role, set: setRole, options: ["all", "member", "core", "lead", "admin"] },
          { label: "Status", value: status, set: setStatus, options: ["all", "active", "suspended"] },
          { label: "Course", value: course, set: setCourse, options: ["all", ...courses] },
          { label: "Branch", value: branch, set: setBranch, options: ["all", ...branches] },
          { label: "Year", value: year, set: setYear, options: ["all", "1", "2", "3", "4"] },
          { label: "Profile", value: completeness, set: setCompleteness, options: ["all", "complete", "incomplete"] },
          { label: "Newsletter", value: newsletter, set: setNewsletter, options: ["all", "subscribed", "off"] },
          { label: "Sort", value: sort, set: setSort, options: ["name", "joined", "active", "events"] },
        ] satisfies { label: string; value: string; set: (value: string) => void; options: string[] }[]).map(({ label, value, set, options }) => (
          <label key={String(label)} className="text-xs text-mute">
            {label}
            <select
              value={value}
              onChange={(e) => set(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm capitalize text-ink"
            >
              {options.map((o) => (
                <option key={o} value={o}>
                  {o === "all" ? "All" : o}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-xs text-mute">Joined from<input type="date" value={joinedFrom} onChange={(e) => setJoinedFrom(e.target.value)} className="mt-1 block rounded-lg border border-border px-3 py-2 text-sm" /></label>
        <label className="text-xs text-mute">Joined to<input type="date" value={joinedTo} onChange={(e) => setJoinedTo(e.target.value)} className="mt-1 block rounded-lg border border-border px-3 py-2 text-sm" /></label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={() =>
            navigator.clipboard
              .writeText(
                filtered
                  .map((m) => m.email)
                  .filter(Boolean)
                  .join(", "),
              )
              .then(() => setNotice("Email list copied."))
          }
          className="rounded-full border border-border px-3 py-2 text-xs font-semibold text-ink"
        >
          Copy email list
        </button>
        {selected.length > 0 && (
          <>
            <span className="text-xs text-mute">
              {selected.length} selected
            </span>
            <button
              onClick={() =>
                exportCsv(filtered.filter((m) => selected.includes(m.uid)))
              }
              className="rounded-full border border-border px-3 py-2 text-xs font-semibold"
            >
              Export selected
            </button>
            <select aria-label="Bulk role" value={bulkRole} onChange={(e) => setBulkRole(e.target.value)} className="rounded-full border border-border bg-card px-3 py-2 text-xs">
              <option value="member">member</option><option value="core">core</option>{actor.role === "admin" && <><option value="lead">lead</option><option value="admin">admin</option></>}
            </select>
            <button disabled={busy} onClick={() => { if (!window.confirm(`Change role for ${selected.length} selected members to ${bulkRole}?`)) return; void action(async () => { const chosen=members.filter((m)=>selected.includes(m.uid)); const results=await Promise.all(chosen.map((m)=>updateMemberRole(m.uid,bulkRole))); setMembers((all)=>all.map((m)=>{const i=chosen.findIndex((c)=>c.uid===m.uid);return i<0?m:{...m,role:results[i].role}})); setSelected([]); setNotice(`Updated ${chosen.length} member roles.`); }); }} className="rounded-full bg-ink px-3 py-2 text-xs font-semibold text-on-ink disabled:opacity-50">Apply role</button>
          </>
        )}
      </div>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[1120px] text-left text-sm">
          <thead className="bg-wash text-[11px] uppercase tracking-wide text-mute">
            <tr>
              <th className="px-3 py-3">
                <input
                  aria-label="Select all visible members"
                  type="checkbox"
                  checked={
                    filtered.length > 0 &&
                    filtered.every((m) => selected.includes(m.uid))
                  }
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [
                            ...new Set([
                              ...selected,
                              ...filtered.map((m) => m.uid),
                            ]),
                          ]
                        : selected.filter(
                            (id) => !filtered.some((m) => m.uid === id),
                          ),
                    )
                  }
                />
              </th>
              {[
                "Member",
                "Enrollment",
                "Course / branch",
                "Year",
                "Role",
                "Status",
                "Events",
                "Joined",
                "Last active",
                "Actions",
              ].map((x) => (
                <th key={x} className="px-3 py-3">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => (
              <tr key={m.uid} className="border-t border-line">
                <td className="px-3 py-3">
                  <input
                    aria-label={`Select ${m.name}`}
                    type="checkbox"
                    checked={selected.includes(m.uid)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, m.uid]
                          : selected.filter((id) => id !== m.uid),
                      )
                    }
                  />
                </td>
                <td className="px-3 py-3">
                  <button
                    onClick={() => setQuick(m)}
                    className="flex items-center gap-3 text-left"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gblue/10 font-semibold text-gblue">
                      {m.photoURL ? (
                        <ImageKitImage
                          src={m.photoURL}
                          alt=""
                          className="size-full object-cover"
                          width={36}
                          height={36}
                        />
                      ) : (
                        m.name.slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <span>
                      <span className="block font-semibold text-ink">
                        {m.name}
                      </span>
                      <span className="text-xs text-mute">{m.email}</span>
                    </span>
                  </button>
                </td>
                <td className="px-3 py-3 text-mute">{m.enrollmentNo || "—"}</td>
                <td className="px-3 py-3 text-mute">
                  {m.course || "—"}
                  <span className="block text-xs">{m.branch}</span>
                </td>
                <td className="px-3 py-3 text-mute">{m.year || "—"}</td>
                <td className="px-3 py-3 capitalize">{m.role}</td>
                <td className="px-3 py-3">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs ${m.status === "suspended" ? "bg-gred/10 text-gred" : "bg-ggreen/10 text-ggreen"}`}
                  >
                    {m.status}
                  </span>
                </td>
                <td className="px-3 py-3">{m.events}</td>
                <td className="px-3 py-3 text-mute">{date(m.joinedAt)}</td>
                <td className="px-3 py-3 text-mute">{date(m.lastActiveAt)}</td>
                <td className="px-3 py-3">
                  <div className="flex gap-2">
                    <Link
                      href={`/admin/members/${m.uid}`}
                      className="text-xs font-semibold text-gblue"
                    >
                      View
                    </Link>
                    <select
                      aria-label={`Change ${m.name} role`}
                      disabled={busy || m.uid === actor.uid}
                      value={m.role}
                      onChange={(e) => void changeRole(m, e.target.value)}
                      className="rounded border border-border bg-card px-2 py-1 text-xs"
                    >
                      <option value="member">member</option>
                      <option value="core">core</option>
                      {actor.role === "admin" && (
                        <>
                          <option value="lead">lead</option>
                          <option value="admin">admin</option>
                        </>
                      )}
                    </select>
                    {m.status === "suspended" ? (
                      <button
                        disabled={busy}
                        onClick={() => void reactivate(m)}
                        className="text-xs text-ggreen"
                      >
                        Reactivate
                      </button>
                    ) : (
                      <button
                        disabled={busy || m.uid === actor.uid}
                        onClick={() => void suspend(m)}
                        className="text-xs text-gred"
                      >
                        Suspend
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="p-10 text-center text-sm text-mute">
            No members match those filters.
          </p>
        )}
      </div>
      <p className="mt-2 text-xs text-mute">
        Showing {filtered.length} members on this page. Filters and export apply to the current page.
      </p>
      {quick && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-overlay/40"
          onClick={() => setQuick(null)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`${quick.name} quick view`}
            className="h-full w-full max-w-md overflow-y-auto bg-card p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setQuick(null)}
              className="float-right rounded-full border border-border px-3 py-1 text-sm"
            >
              Close
            </button>
            <div className="mt-8 flex items-center gap-4">
              <span className="flex size-16 items-center justify-center rounded-full bg-gblue/10 text-xl font-bold text-gblue">
                {quick.photoURL ? (
                  <ImageKitImage
                    src={quick.photoURL}
                    alt=""
                    className="size-16 rounded-full object-cover"
                    width={64}
                    height={64}
                  />
                ) : (
                  quick.name.slice(0, 1)
                )}
              </span>
              <div>
                <h2 className="text-xl font-bold text-ink">{quick.name}</h2>
                <p className="text-sm text-mute">{quick.email}</p>
              </div>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
              {[
                ["Role", quick.role],
                ["Status", quick.status],
                ["Enrollment", quick.enrollmentNo || "—"],
                ["Course", quick.course || "—"],
                ["Branch", quick.branch || "—"],
                ["Newsletter", quick.newsletter ? "Subscribed" : "Off"],
                ["Events attended", quick.events],
                ["Joined", date(quick.joinedAt)],
              ].map(([k, v]) => (
                <div key={String(k)}>
                  <dt className="text-xs text-mute">{k}</dt>
                  <dd className="mt-1 font-medium capitalize text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <Link
              href={`/admin/members/${quick.uid}`}
              className="mt-6 inline-flex rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
            >
              Open member details
            </Link>
            <button onClick={() => { setDeleteTarget(quick); setTypedEmail(""); }} className="ml-3 mt-6 rounded-full border border-gred/40 px-4 py-2 text-sm font-semibold text-gred">Delete member</button>
            <label className="mt-8 block text-sm font-semibold text-ink">
              Private admin note
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                className="mt-2 w-full rounded-xl border border-border p-3 text-sm font-normal"
              />
            </label>
            <button
              disabled={busy || !note.trim()}
              onClick={() =>
                void action(async () => {
                  await addMemberNote(quick.uid, note);
                  setNote("");
                  setNotice("Private note saved.");
                })
              }
              className="mt-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
            >
              Save note
            </button>
          </aside>
        </div>
      )}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-overlay/50 p-4">
          <section role="alertdialog" aria-modal="true" className="w-full max-w-md rounded-2xl bg-card p-6">
            <h2 className="text-xl font-bold text-ink">Delete {deleteTarget.name}?</h2>
            <p className="mt-3 text-sm leading-6 text-mute">This removes the sign-in account, profile and ImageKit photo, and unsubscribes the member. Issued certificates remain valid and verifiable. Suspending is safer when you only need to block access.</p>
            <label className="mt-4 block text-sm text-ink">Type {deleteTarget.email} to confirm<input value={typedEmail} onChange={(e) => setTypedEmail(e.target.value)} className="mt-1 block w-full rounded-lg border border-border px-3 py-2" /></label>
            <div className="mt-5 flex justify-end gap-2"><button onClick={() => setDeleteTarget(null)} className="rounded-full border border-border px-4 py-2 text-sm">Cancel</button><button disabled={busy || typedEmail.toLowerCase() !== deleteTarget.email.toLowerCase()} onClick={() => void action(async () => { await deleteMember(deleteTarget.uid, typedEmail); setMembers((all) => all.filter((m) => m.uid !== deleteTarget.uid)); setQuick(null); setDeleteTarget(null); setNotice("Member deleted. Certificates were retained."); })} className="rounded-full bg-gred px-4 py-2 text-sm font-semibold text-on-red disabled:opacity-50">Delete permanently</button></div>
          </section>
        </div>
      )}
    </main>
  );
}
