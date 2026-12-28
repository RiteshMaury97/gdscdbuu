"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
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

const leadershipRoles = new Set(["admin", "core", "lead"]);
const pageSize = 15;
const date = (value: string | null) => formatDate(value);
const roleNames: Record<string, string> = {
  admin: "Admin",
  core: "Core team",
  lead: "Lead",
  member: "Member",
};

export function MemberDirectory({
  initialMembers,
  actor,
}: {
  initialMembers: AdminMember[];
  actor: { uid: string; role: string };
}) {
  const [members, setMembers] = useState(initialMembers);
  const [section, setSection] = useState<"leadership" | "members">(
    "leadership",
  );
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
  const [shortcut, setShortcut] = useState("all");
  const [sort, setSort] = useState("name");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkRole, setBulkRole] = useState("member");
  const [leadershipPage, setLeadershipPage] = useState(1);
  const [membersPage, setMembersPage] = useState(1);
  const [panelOpen, setPanelOpen] = useState(false);
  const [dockVisible, setDockVisible] = useState(true);
  const [quick, setQuick] = useState<AdminMember | null>(null);
  const [note, setNote] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminMember | null>(null);
  const [typedEmail, setTypedEmail] = useState("");
  const courses = useMemo(
    () =>
      [
        ...new Set(members.map((member) => member.course).filter(Boolean)),
      ].sort(),
    [members],
  );
  const branches = useMemo(
    () =>
      [
        ...new Set(members.map((member) => member.branch).filter(Boolean)),
      ].sort(),
    [members],
  );
  const filtered = useMemo(
    () =>
      members
        .filter(
          (member) =>
            `${member.name} ${member.email} ${member.enrollmentNo}`
              .toLowerCase()
              .includes(search.toLowerCase()) &&
            (role === "all" || member.role === role) &&
            (status === "all" || member.status === status) &&
            (course === "all" || member.course === course) &&
            (branch === "all" || member.branch === branch) &&
            (year === "all" || String(member.year) === year) &&
            (completeness === "all" ||
              (completeness === "complete") === member.complete) &&
            (newsletter === "all" ||
              member.newsletter === (newsletter === "subscribed")) &&
            (!joinedFrom ||
              (!!member.joinedAt && member.joinedAt >= joinedFrom)) &&
            (!joinedTo ||
              (!!member.joinedAt &&
                member.joinedAt.slice(0, 10) <= joinedTo)) &&
            (shortcut === "all" ||
              (shortcut === "incomplete" && !member.complete) ||
              (shortcut === "new" &&
                !!member.joinedAt &&
                Date.now() - new Date(member.joinedAt).getTime() <
                  7 * 86400000) ||
              (shortcut === "suspended" && member.status === "suspended") ||
              (shortcut === "no-events" && member.events === 0)),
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
    [
      members,
      search,
      role,
      status,
      course,
      branch,
      year,
      completeness,
      newsletter,
      joinedFrom,
      joinedTo,
      shortcut,
      sort,
    ],
  );
  const leaders = filtered.filter((member) => leadershipRoles.has(member.role));
  const regularMembers = filtered.filter((member) => member.role === "member");
  const leadershipPageCount = Math.max(1, Math.ceil(leaders.length / pageSize));
  const membersPageCount = Math.max(
    1,
    Math.ceil(regularMembers.length / pageSize),
  );
  const leadershipPageSafe = Math.min(leadershipPage, leadershipPageCount);
  const membersPageSafe = Math.min(membersPage, membersPageCount);
  const visible =
    section === "leadership"
      ? leaders.slice(
          (leadershipPageSafe - 1) * pageSize,
          leadershipPageSafe * pageSize,
        )
      : regularMembers.slice(
          (membersPageSafe - 1) * pageSize,
          membersPageSafe * pageSize,
        );
  const totals = {
    fresh: members.filter(
      (member) =>
        member.joinedAt &&
        new Date(member.joinedAt).getMonth() === new Date().getMonth() &&
        new Date(member.joinedAt).getFullYear() === new Date().getFullYear(),
    ).length,
    leadership: members.filter((member) => leadershipRoles.has(member.role))
      .length,
    incomplete: members.filter((member) => !member.complete).length,
    suspended: members.filter((member) => member.status === "suspended").length,
  };
  const availableAdmins = members.filter(
    (member) => member.role === "admin",
  ).length;
  const availableCore = members.filter(
    (member) => member.role === "core",
  ).length;

  function resetPages() {
    setLeadershipPage(1);
    setMembersPage(1);
  }
  function setSectionAndRole(next: "leadership" | "members") {
    setSection(next);
    setRole(next === "members" ? "member" : "all");
    resetPages();
  }
  function setRoleAndReset(next: string) {
    setRole(next);
    resetPages();
  }
  function setStatusAndReset(next: string) {
    setStatus(next);
    resetPages();
  }
  function clearFilters() {
    setSearch("");
    setRole(section === "members" ? "member" : "all");
    setStatus("all");
    setCourse("all");
    setBranch("all");
    setYear("all");
    setCompleteness("all");
    setNewsletter("all");
    setJoinedFrom("");
    setJoinedTo("");
    setShortcut("all");
    setSort("name");
    setSelected([]);
    resetPages();
  }
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await fn();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }
  function exportCsv(data: AdminMember[]) {
    const content = [
      "name,email,enrollmentNo,course,branch,year,role,status,eventsAttended,joinedAt",
      ...data.map((member) =>
        [
          member.name,
          member.email,
          member.enrollmentNo,
          member.course,
          member.branch,
          member.year,
          member.role,
          member.status,
          member.events,
          member.joinedAt ?? "",
        ]
          .map((value) => `"${String(value).replaceAll('"', '""')}"`)
          .join(","),
      ),
    ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "gdg-members-filtered.csv";
    link.click();
    URL.revokeObjectURL(url);
  }
  async function copyEmails() {
    const emails = filtered
      .map((member) => member.email)
      .filter(Boolean)
      .join(", ");
    try {
      await navigator.clipboard.writeText(emails);
      setNotice("Filtered email list copied.");
    } catch {
      setNotice(
        emails || "There are no email addresses in the current results.",
      );
    }
  }
  async function changeRole(member: AdminMember, next: string) {
    if (
      !window.confirm(
        `Change ${member.name}'s role to ${roleNames[next] ?? next}?`,
      )
    )
      return;
    await action(async () => {
      const result = await updateMemberRole(member.uid, next);
      setMembers((all) =>
        all.map((item) =>
          item.uid === member.uid ? { ...item, role: result.role } : item,
        ),
      );
      setNotice(`${member.name}'s role is now ${roleNames[next] ?? next}.`);
    });
  }
  async function suspend(member: AdminMember) {
    const reason = window.prompt(
      `Suspend ${member.name}? Add an optional reason:`,
      "",
    );
    if (
      reason === null ||
      !window.confirm(
        `Suspend ${member.name}? They will lose access to the member area.`,
      )
    )
      return;
    await action(async () => {
      const result = await updateMemberStatus(member.uid, "suspended", reason);
      setMembers((all) =>
        all.map((item) =>
          item.uid === member.uid ? { ...item, status: result.status } : item,
        ),
      );
    });
  }
  async function reactivate(member: AdminMember) {
    await action(async () => {
      await updateMemberStatus(member.uid, "active");
      setMembers((all) =>
        all.map((item) =>
          item.uid === member.uid ? { ...item, status: "active" } : item,
        ),
      );
    });
  }

  const fieldClass =
    "mt-1 block w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink";
  const cardClass = "rounded-2xl border border-line bg-card shadow-sm";
  function pagination(
    page: number,
    count: number,
    setPage: (value: number) => void,
    label: string,
    total: number,
  ) {
    return (
      <div className="flex flex-col items-center justify-between gap-3 border-t border-line bg-wash/50 px-4 py-3 sm:flex-row">
        <p className="text-xs text-mute">
          Showing {total ? (page - 1) * pageSize + 1 : 0}–
          {Math.min(page * pageSize, total)} of {total} {label}
        </p>
        <nav
          aria-label={`${label} pagination`}
          className="flex items-center gap-1"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(Math.max(1, page - 1))}
            className="rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-medium disabled:opacity-40"
          >
            Prev
          </button>
          {Array.from({ length: count }, (_, index) => index + 1).map(
            (value) => (
              <button
                key={value}
                type="button"
                aria-current={page === value ? "page" : undefined}
                onClick={() => setPage(value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${page === value ? "bg-ink text-on-ink" : "border border-line bg-card text-ink hover:bg-wash"}`}
              >
                {value}
              </button>
            ),
          )}
          <button
            type="button"
            disabled={page >= count}
            onClick={() => setPage(Math.min(count, page + 1))}
            className="rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-medium disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      </div>
    );
  }
  function renderRows(rows: AdminMember[]) {
    return rows.map((member) => (
      <tr key={member.uid} className="border-t border-line align-middle">
        <td className="px-3 py-3">
          <input
            aria-label={`Select ${member.name}`}
            type="checkbox"
            checked={selected.includes(member.uid)}
            onChange={(event) =>
              setSelected(
                event.target.checked
                  ? [...selected, member.uid]
                  : selected.filter((uid) => uid !== member.uid),
              )
            }
          />
        </td>
        <td className="px-3 py-3">
          <button
            type="button"
            onClick={() => setQuick(member)}
            className="flex items-center gap-3 text-left"
          >
            <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gblue/10 font-semibold text-gblue">
              {member.photoURL ? (
                <ImageKitImage
                  src={member.photoURL}
                  alt=""
                  className="size-full object-cover"
                  width={36}
                  height={36}
                />
              ) : (
                member.name.slice(0, 1).toUpperCase()
              )}
            </span>
            <span>
              <span className="block font-semibold text-ink">
                {member.name}
              </span>
              <span className="text-xs text-mute">{member.email}</span>
            </span>
          </button>
        </td>
        <td className="px-3 py-3 text-mute">{member.enrollmentNo || "—"}</td>
        <td className="px-3 py-3 text-mute">
          {member.course || "—"}
          <span className="block text-xs">{member.branch}</span>
        </td>
        <td className="px-3 py-3 text-mute">{member.year || "—"}</td>
        <td className="px-3 py-3">
          <span className="rounded-full bg-gblue/10 px-2.5 py-1 text-xs font-medium capitalize text-gblue">
            {roleNames[member.role] ?? member.role}
          </span>
        </td>
        <td className="px-3 py-3">
          <span
            className={`rounded-full px-2.5 py-1 text-xs ${member.status === "suspended" ? "bg-gred/10 text-gred" : "bg-ggreen/10 text-ggreen"}`}
          >
            {member.status}
          </span>
        </td>
        <td className="px-3 py-3 text-center">{member.events}</td>
        <td className="px-3 py-3 text-mute">{date(member.joinedAt)}</td>
        <td className="px-3 py-3 text-mute">{date(member.lastActiveAt)}</td>
        <td className="px-3 py-3">
          <div className="flex items-center gap-2">
            <Link
              href={`/admin/members/${member.uid}`}
              className="text-xs font-semibold text-gblue"
            >
              View
            </Link>
            <select
              aria-label={`Change ${member.name} role`}
              disabled={busy || member.uid === actor.uid}
              value={member.role}
              onChange={(event) => void changeRole(member, event.target.value)}
              className="rounded-lg border border-line bg-card px-2 py-1 text-xs"
            >
              <option value="member">Member</option>
              <option value="core">Core team</option>
              {(actor.role === "admin" || actor.role === "superadmin") && (
                <>
                  <option value="lead">Lead</option>
                  <option value="admin">Admin</option>
                </>
              )}
            </select>
            {member.status === "suspended" ? (
              <button
                disabled={busy}
                onClick={() => void reactivate(member)}
                className="text-xs font-semibold text-ggreen"
              >
                Activate
              </button>
            ) : (
              <button
                disabled={busy || member.uid === actor.uid}
                onClick={() => void suspend(member)}
                className="text-xs font-semibold text-gred"
              >
                Suspend
              </button>
            )}
          </div>
        </td>
      </tr>
    ));
  }

  return (
    <main className="mx-auto max-w-7xl px-4 pb-40 pt-8 sm:px-7">
      <header className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.18em] text-gblue">
            Chapter administration
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Members &amp; Leadership
          </h1>
          <p className="mt-1.5 text-sm text-mute">
            Find members, review profiles, and keep roles and access current.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copyEmails()}
            className="rounded-full border border-line bg-card px-4 py-2 text-xs font-semibold text-ink hover:bg-wash"
          >
            Copy email list
          </button>
          <button
            type="button"
            onClick={() => exportCsv(filtered)}
            className="rounded-full border border-line bg-card px-4 py-2 text-xs font-semibold text-ink hover:bg-wash"
          >
            Export filtered CSV
          </button>
        </div>
      </header>

      <section
        aria-label="Chapter statistics"
        className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
      >
        {[
          { label: "Total members", value: members.length, tone: "text-ink" },
          { label: "New this month", value: totals.fresh, tone: "text-ink" },
          {
            label: "Leadership & core",
            value: totals.leadership,
            tone: "text-gblue",
          },
          {
            label: "Incomplete profiles",
            value: totals.incomplete,
            tone: "text-gyellow",
          },
          { label: "Suspended", value: totals.suspended, tone: "text-gred" },
        ].map((item) => (
          <article key={item.label} className={`${cardClass} p-4`}>
            <p className="text-xs font-medium text-mute">{item.label}</p>
            <p
              className={`mt-2 text-2xl font-bold tracking-tight ${item.tone}`}
            >
              {item.value}
            </p>
          </article>
        ))}
      </section>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Member groups"
          className="inline-flex w-full rounded-full border border-line bg-wash p-1 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === "leadership"}
            onClick={() => setSectionAndRole("leadership")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full px-5 py-2 text-xs font-bold sm:flex-none ${section === "leadership" ? "bg-card text-ink shadow-sm" : "text-mute hover:text-ink"}`}
          >
            Leadership team{" "}
            <span className="rounded-full bg-gblue/10 px-2 py-0.5 text-gblue">
              {leaders.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === "members"}
            onClick={() => setSectionAndRole("members")}
            className={`flex flex-1 items-center justify-center gap-2 rounded-full px-5 py-2 text-xs font-bold sm:flex-none ${section === "members" ? "bg-card text-ink shadow-sm" : "text-mute hover:text-ink"}`}
          >
            Regular members{" "}
            <span className="rounded-full bg-ggreen/10 px-2 py-0.5 text-ggreen">
              {regularMembers.length}
            </span>
          </button>
        </div>
        {search.trim() && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              resetPages();
            }}
            className="self-start rounded-full border border-gblue/30 bg-gblue/5 px-3 py-1.5 text-xs text-gblue sm:self-auto"
          >
            Search: <strong>{search}</strong> · Clear
          </button>
        )}
      </div>

      <div
        className="mt-4 flex flex-wrap items-center gap-2"
        aria-label="Quick filters"
      >
        {[
          { key: "all", label: "All" },
          { key: "incomplete", label: "Incomplete" },
          { key: "new", label: "New this week" },
          { key: "suspended", label: "Suspended" },
          { key: "no-events", label: "No events attended" },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={shortcut === item.key}
            onClick={() => {
              setShortcut(item.key);
              resetPages();
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${shortcut === item.key ? "bg-ink text-on-ink" : "border border-line bg-card text-ink hover:bg-wash"}`}
          >
            {item.label}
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

      {section === "leadership" ? (
        <section role="tabpanel" aria-label="Leadership team" className="mt-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="size-2 rounded-full bg-gblue" />
                <h2 className="text-xl font-bold tracking-tight text-ink">
                  Leadership &amp; core team
                </h2>
                <span className="rounded-full bg-gblue/10 px-2.5 py-0.5 text-xs font-semibold text-gblue">
                  {leaders.length} actual
                </span>
              </div>
              <p className="mt-1 text-xs text-mute">
                Admins, core team, and chapter leads. Only available profiles
                are shown.
              </p>
            </div>
            <div
              role="tablist"
              aria-label="Leadership role filter"
              className="inline-flex max-w-full flex-wrap rounded-xl border border-line bg-card p-1 shadow-sm"
            >
              {[
                { value: "all", label: "All" },
                { value: "admin", label: "Admins" },
                { value: "core", label: "Core team" },
                { value: "lead", label: "Leads" },
              ].map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="tab"
                  aria-selected={role === item.value}
                  onClick={() => setRoleAndReset(item.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${role === item.value ? "bg-ink text-on-ink" : "text-mute hover:text-ink"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          {(availableAdmins < pageSize || availableCore < pageSize) && (
            <p className="mb-4 rounded-2xl border border-gyellow/40 bg-gyellow/10 px-4 py-3 text-xs text-ink">
              Showing actual available profiles ({availableAdmins}/{pageSize}{" "}
              Admins, {availableCore}/{pageSize} Core team). No placeholder
              members are added.
            </p>
          )}
          <div className={`${cardClass} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="min-w-[1120px] w-full text-left text-sm">
                <thead className="bg-wash text-[11px] uppercase tracking-wider text-mute">
                  <tr>
                    <th className="px-3 py-3">
                      <input
                        aria-label="Select all visible leadership members"
                        type="checkbox"
                        checked={
                          visible.length > 0 &&
                          visible.every((member) =>
                            selected.includes(member.uid),
                          )
                        }
                        onChange={(event) =>
                          setSelected(
                            event.target.checked
                              ? [
                                  ...new Set([
                                    ...selected,
                                    ...visible.map((member) => member.uid),
                                  ]),
                                ]
                              : selected.filter(
                                  (uid) =>
                                    !visible.some(
                                      (member) => member.uid === uid,
                                    ),
                                ),
                          )
                        }
                      />
                    </th>
                    {[
                      "Leader",
                      "Enrollment",
                      "Course / branch",
                      "Year",
                      "Role",
                      "Status",
                      "Events",
                      "Joined",
                      "Last active",
                      "Actions",
                    ].map((label) => (
                      <th key={label} className="px-3 py-3">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>{renderRows(visible)}</tbody>
              </table>
            </div>
            {visible.length === 0 && (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-ink">
                  No leadership profiles match your current filters
                </p>
                <p className="mt-1 text-xs text-mute">
                  Try clearing your search or choosing another role.
                </p>
              </div>
            )}
            {pagination(
              leadershipPageSafe,
              leadershipPageCount,
              setLeadershipPage,
              "leadership profiles",
              leaders.length,
            )}
          </div>
        </section>
      ) : (
        <section role="tabpanel" aria-label="Regular members" className="mt-6">
          <div className="mb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="size-2 rounded-full bg-ggreen" />
              <h2 className="text-xl font-bold tracking-tight text-ink">
                Regular members
              </h2>
              <span className="rounded-full bg-ggreen/10 px-2.5 py-0.5 text-xs font-semibold text-ggreen">
                {regularMembers.length} actual
              </span>
            </div>
            <p className="mt-1 text-xs text-mute">
              Members with the regular chapter member role.
            </p>
          </div>
          <div className={`${cardClass} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="min-w-[1120px] w-full text-left text-sm">
                <thead className="bg-wash text-[11px] uppercase tracking-wider text-mute">
                  <tr>
                    <th className="px-3 py-3">
                      <input
                        aria-label="Select all visible regular members"
                        type="checkbox"
                        checked={
                          visible.length > 0 &&
                          visible.every((member) =>
                            selected.includes(member.uid),
                          )
                        }
                        onChange={(event) =>
                          setSelected(
                            event.target.checked
                              ? [
                                  ...new Set([
                                    ...selected,
                                    ...visible.map((member) => member.uid),
                                  ]),
                                ]
                              : selected.filter(
                                  (uid) =>
                                    !visible.some(
                                      (member) => member.uid === uid,
                                    ),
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
                    ].map((label) => (
                      <th key={label} className="px-3 py-3">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>{renderRows(visible)}</tbody>
              </table>
            </div>
            {visible.length === 0 && (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-ink">
                  No regular members match your current filters
                </p>
                <p className="mt-1 text-xs text-mute">
                  Actual members appear here when their role is set to member.
                </p>
              </div>
            )}
            {pagination(
              membersPageSafe,
              membersPageCount,
              setMembersPage,
              "regular members",
              regularMembers.length,
            )}
          </div>
        </section>
      )}

      {selected.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card p-3">
          <span className="mr-1 text-xs text-mute">
            {selected.length} selected
          </span>
          <button
            type="button"
            onClick={() =>
              exportCsv(
                filtered.filter((member) => selected.includes(member.uid)),
              )
            }
            className="rounded-full border border-line px-3 py-2 text-xs font-semibold"
          >
            Export selected
          </button>
          <select
            aria-label="Bulk role"
            value={bulkRole}
            onChange={(event) => setBulkRole(event.target.value)}
            className="rounded-full border border-line bg-card px-3 py-2 text-xs"
          >
            <option value="member">Member</option>
            <option value="core">Core team</option>
            {(actor.role === "admin" || actor.role === "superadmin") && (
              <>
                <option value="lead">Lead</option>
                <option value="admin">Admin</option>
              </>
            )}
          </select>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (
                !window.confirm(
                  `Change role for ${selected.length} selected members to ${roleNames[bulkRole] ?? bulkRole}?`,
                )
              )
                return;
              void action(async () => {
                const chosen = members.filter((member) =>
                  selected.includes(member.uid),
                );
                const results = await Promise.all(
                  chosen.map((member) =>
                    updateMemberRole(member.uid, bulkRole),
                  ),
                );
                setMembers((all) =>
                  all.map((member) => {
                    const index = chosen.findIndex(
                      (item) => item.uid === member.uid,
                    );
                    return index < 0
                      ? member
                      : { ...member, role: results[index].role };
                  }),
                );
                setSelected([]);
                setNotice(`Updated ${chosen.length} member roles.`);
              });
            }}
            className="rounded-full bg-ink px-3 py-2 text-xs font-semibold text-on-ink disabled:opacity-50"
          >
            Apply role
          </button>
          <button
            type="button"
            onClick={() => setSelected([])}
            className="rounded-full px-3 py-2 text-xs text-mute"
          >
            Clear selection
          </button>
        </div>
      )}

      <button
        type="button"
        aria-label="Open member search panel"
        onClick={() => setPanelOpen(true)}
        className="fixed bottom-28 right-5 z-30 flex size-12 items-center justify-center rounded-full bg-gblue text-on-blue shadow-lg"
      >
        <Search aria-hidden="true" className="size-5" />
      </button>
      {dockVisible ? (
        <div className="fixed inset-x-3 bottom-3 z-30 mx-auto max-w-5xl rounded-2xl border border-gblue/40 bg-card p-2 shadow-xl sm:bottom-5 sm:rounded-full sm:p-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Member section"
              value={section}
              onChange={(event) =>
                setSectionAndRole(
                  event.target.value as "leadership" | "members",
                )
              }
              className="min-w-36 flex-1 rounded-full border border-line bg-card px-3 py-2 text-xs font-semibold text-ink sm:flex-none"
            >
              <option value="leadership">Leadership team</option>
              <option value="members">Regular members</option>
            </select>
            <select
              aria-label="Filter by role"
              value={role}
              onChange={(event) => setRoleAndReset(event.target.value)}
              className="min-w-28 flex-1 rounded-full border border-line bg-card px-3 py-2 text-xs text-ink sm:flex-none"
            >
              <option value="all">All roles</option>
              <option value="admin">Admin</option>
              <option value="core">Core team</option>
              <option value="lead">Lead</option>
              <option value="member">Member</option>
            </select>
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(event) => setStatusAndReset(event.target.value)}
              className="min-w-28 flex-1 rounded-full border border-line bg-card px-3 py-2 text-xs text-ink sm:flex-none"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
            <input
              aria-label="Search members"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                resetPages();
              }}
              placeholder="Search name, email or ID"
              className="min-w-36 flex-[2] rounded-full border border-line bg-card px-3 py-2 text-xs text-ink"
            />
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-full border border-line px-3 py-2 text-xs font-semibold text-ink"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className="rounded-full bg-gblue px-3.5 py-2 text-xs font-semibold text-on-blue"
            >
              Filters
            </button>
            <button
              type="button"
              onClick={() => setDockVisible(false)}
              className="rounded-full px-3 py-2 text-xs font-semibold text-mute"
            >
              Close
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          aria-label="Show member search dock"
          onClick={() => setDockVisible(true)}
          className="fixed bottom-5 right-5 z-30 flex size-12 items-center justify-center rounded-full border border-line bg-card text-gblue shadow-lg"
        >
          <Search aria-hidden="true" className="size-5" />
        </button>
      )}

      {panelOpen && (
        <div
          className="fixed inset-0 z-40 bg-overlay/40"
          onClick={() => setPanelOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Member filters"
            onClick={(event) => event.stopPropagation()}
            className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-card shadow-xl"
          >
            <header className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-ink">
                  Search &amp; filters
                </h2>
                <p className="mt-1 text-xs text-mute">
                  Results update as you edit these controls.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                className="rounded-full border border-line px-3 py-1.5 text-sm"
              >
                Close
              </button>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              <label className="block text-xs font-medium text-mute">
                Search name, email or enrollment
                <input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    resetPages();
                  }}
                  className={fieldClass}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    label: "Role",
                    value: role,
                    set: setRoleAndReset,
                    options: ["all", "admin", "core", "lead", "member"],
                  },
                  {
                    label: "Status",
                    value: status,
                    set: setStatusAndReset,
                    options: ["all", "active", "suspended"],
                  },
                  {
                    label: "Course",
                    value: course,
                    set: (value: string) => {
                      setCourse(value);
                      resetPages();
                    },
                    options: ["all", ...courses],
                  },
                  {
                    label: "Branch",
                    value: branch,
                    set: (value: string) => {
                      setBranch(value);
                      resetPages();
                    },
                    options: ["all", ...branches],
                  },
                  {
                    label: "Year",
                    value: year,
                    set: (value: string) => {
                      setYear(value);
                      resetPages();
                    },
                    options: ["all", "1", "2", "3", "4"],
                  },
                  {
                    label: "Profile",
                    value: completeness,
                    set: (value: string) => {
                      setCompleteness(value);
                      resetPages();
                    },
                    options: ["all", "complete", "incomplete"],
                  },
                  {
                    label: "Newsletter",
                    value: newsletter,
                    set: (value: string) => {
                      setNewsletter(value);
                      resetPages();
                    },
                    options: ["all", "subscribed", "off"],
                  },
                  {
                    label: "Sort",
                    value: sort,
                    set: (value: string) => {
                      setSort(value);
                      resetPages();
                    },
                    options: ["name", "joined", "active", "events"],
                  },
                ].map((filter) => (
                  <label
                    key={filter.label}
                    className="text-xs font-medium text-mute"
                  >
                    {filter.label}
                    <select
                      value={filter.value}
                      onChange={(event) => filter.set(event.target.value)}
                      className={fieldClass}
                    >
                      {filter.options.map((option) => (
                        <option key={option} value={option}>
                          {option === "all" ? "All" : option}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium text-mute">
                  Joined from
                  <input
                    type="date"
                    value={joinedFrom}
                    onChange={(event) => {
                      setJoinedFrom(event.target.value);
                      resetPages();
                    }}
                    className={fieldClass}
                  />
                </label>
                <label className="text-xs font-medium text-mute">
                  Joined to
                  <input
                    type="date"
                    value={joinedTo}
                    onChange={(event) => {
                      setJoinedTo(event.target.value);
                      resetPages();
                    }}
                    className={fieldClass}
                  />
                </label>
              </div>
              <label className="block text-xs font-medium text-mute">
                Quick filter
                <select
                  value={shortcut}
                  onChange={(event) => {
                    setShortcut(event.target.value);
                    resetPages();
                  }}
                  className={fieldClass}
                >
                  <option value="all">All members</option>
                  <option value="incomplete">Incomplete</option>
                  <option value="new">New this week</option>
                  <option value="suspended">Suspended</option>
                  <option value="no-events">No events attended</option>
                </select>
              </label>
              <p className="rounded-xl bg-wash p-3 text-xs text-mute">
                {filtered.length} matching members on the currently loaded page.
              </p>
            </div>
            <footer className="flex justify-between border-t border-line p-4">
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-full border border-line px-4 py-2 text-sm font-semibold"
              >
                Clear filters
              </button>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                className="rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
              >
                Done
              </button>
            </footer>
          </aside>
        </div>
      )}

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
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQuick(null)}
              className="float-right rounded-full border border-line px-3 py-1 text-sm"
            >
              Close
            </button>
            <div className="mt-8 flex items-center gap-4">
              <span className="flex size-16 items-center justify-center overflow-hidden rounded-full bg-gblue/10 text-xl font-bold text-gblue">
                {quick.photoURL ? (
                  <ImageKitImage
                    src={quick.photoURL}
                    alt=""
                    className="size-full object-cover"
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
                ["Role", roleNames[quick.role] ?? quick.role],
                ["Status", quick.status],
                ["Enrollment", quick.enrollmentNo || "—"],
                ["Course", quick.course || "—"],
                ["Branch", quick.branch || "—"],
                ["Newsletter", quick.newsletter ? "Subscribed" : "Off"],
                ["Events attended", quick.events],
                ["Joined", date(quick.joinedAt)],
              ].map(([label, value]) => (
                <div key={String(label)}>
                  <dt className="text-xs text-mute">{label}</dt>
                  <dd className="mt-1 font-medium capitalize text-ink">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <Link
              href={`/admin/members/${quick.uid}`}
              className="mt-6 inline-flex rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
            >
              Open member details
            </Link>
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(quick);
                setTypedEmail("");
              }}
              className="ml-3 mt-6 rounded-full border border-gred/40 px-4 py-2 text-sm font-semibold text-gred"
            >
              Delete member
            </button>
            <label className="mt-8 block text-sm font-semibold text-ink">
              Private admin note
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={3}
                className="mt-2 w-full rounded-xl border border-line p-3 text-sm font-normal"
              />
            </label>
            <button
              type="button"
              disabled={busy || !note.trim()}
              onClick={() =>
                void action(async () => {
                  await addMemberNote(quick.uid, note);
                  setNote("");
                  setNotice("Private note saved.");
                })
              }
              className="mt-2 rounded-full border border-line px-4 py-2 text-sm font-semibold"
            >
              Save note
            </button>
          </aside>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-overlay/50 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-card p-6"
          >
            <h2 className="text-xl font-bold text-ink">
              Delete {deleteTarget.name}?
            </h2>
            <p className="mt-3 text-sm leading-6 text-mute">
              This removes the sign-in account, profile and ImageKit photo, and
              unsubscribes the member. Issued certificates remain valid and
              verifiable. Suspending is safer when you only need to block
              access.
            </p>
            <label className="mt-4 block text-sm text-ink">
              Type {deleteTarget.email} to confirm
              <input
                value={typedEmail}
                onChange={(event) => setTypedEmail(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-line px-3 py-2"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-line px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  typedEmail.toLowerCase() !== deleteTarget.email.toLowerCase()
                }
                onClick={() =>
                  void action(async () => {
                    await deleteMember(deleteTarget.uid, typedEmail);
                    setMembers((all) =>
                      all.filter((member) => member.uid !== deleteTarget.uid),
                    );
                    setQuick(null);
                    setDeleteTarget(null);
                    setSelected((all) =>
                      all.filter((uid) => uid !== deleteTarget.uid),
                    );
                    setNotice("Member deleted. Certificates were retained.");
                  })
                }
                className="rounded-full bg-gred px-4 py-2 text-sm font-semibold text-on-red disabled:opacity-50"
              >
                Delete permanently
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
