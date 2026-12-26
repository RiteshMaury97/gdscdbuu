"use client";
import { useMemo, useState, type FormEvent } from "react";
import {
  createInvitedMember,
  reissueInvitationAction,
  revokeInvitationAction,
} from "../actions";

export type InvitationRow = {
  id: string;
  name: string;
  email: string;
  title: string;
  platform: string;
  status: string;
  delivery: string;
  createdAt: string | null;
  expiresAt: string | null;
  redeemedAt: string | null;
};
export type PublicInvitationCandidate = {
  id: string;
  name: string;
  title: string;
  email: string;
};
const date = (value: string | null) =>
  value ? `${value.slice(0, 19).replace("T", " ")} UTC` : "—";

export default function InvitationManager({
  initialRows,
  candidates,
}: {
  initialRows: InvitationRow[];
  candidates: PublicInvitationCandidate[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [memberId, setMemberId] = useState(candidates[0]?.id ?? "");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("member");
  const [status, setStatus] = useState("all");
  const [platform, setPlatform] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const selectedMember = candidates.find(
    (candidate) => candidate.id === memberId,
  );
  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        const day = row.createdAt?.slice(0, 10) ?? "";
        return (
          (status === "all" || row.status === status) &&
          (platform === "all" || row.platform === platform) &&
          (!from || day >= from) &&
          (!to || day <= to) &&
          `${row.name} ${row.email}`
            .toLowerCase()
            .includes(search.toLowerCase())
        );
      }),
    [rows, status, platform, from, to, search],
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedMember) return;
    setBusy(true);
    setNotice("");
    try {
      const invitedEmail = email.trim() || selectedMember.email;
      const result = await createInvitedMember({
        memberId,
        email: invitedEmail,
        role,
      });
      if (!result.success) {
        setNotice(result.error);
        return;
      }
      setNotice(
        result.delivery === "sent"
          ? "Invitation email sent to the public team member."
          : "Invitation created. Email delivery failed; use Reissue to rotate the link and retry.",
      );
      const createdAt = new Date().toISOString();
      setRows((current) => [
        {
          id: result.invitationId,
          name: selectedMember.name,
          email: invitedEmail.trim().toLowerCase(),
          title: selectedMember.title,
          platform: "gdg",
          status: result.delivery,
          delivery: result.delivery,
          createdAt,
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
          redeemedAt: null,
        },
        ...current,
      ]);
      setEmail("");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not create the invitation.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function reissue(row: InvitationRow) {
    if (
      !window.confirm(
        `Reissue the invitation for ${row.name}? The current link will stop working.`,
      )
    )
      return;
    setBusy(true);
    setNotice("");
    try {
      const result = await reissueInvitationAction(row.id);
      setNotice(
        result.delivery === "sent"
          ? "A new invitation was emailed. The old link is invalid."
          : "The old link is invalid, but email delivery failed. Reissue again to rotate and retry.",
      );
      const createdAt = new Date().toISOString();
      setRows((current) => [
        {
          ...row,
          id: result.invitationId,
          status: result.delivery,
          delivery: result.delivery,
          createdAt,
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
          redeemedAt: null,
        },
        ...current.map((item) =>
          item.id === row.id ? { ...item, status: "superseded" } : item,
        ),
      ]);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not reissue this invitation.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function revoke(row: InvitationRow) {
    if (!window.confirm(`Revoke the invitation for ${row.name}?`)) return;
    setBusy(true);
    setNotice("");
    try {
      await revokeInvitationAction(row.id);
      setRows((current) =>
        current.map((item) =>
          item.id === row.id ? { ...item, status: "revoked" } : item,
        ),
      );
      setNotice("Invitation revoked.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not revoke this invitation.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-6">
      <form
        onSubmit={submit}
        className="grid gap-4 rounded-2xl border border-line bg-card p-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        <h2 className="text-xl font-semibold text-ink sm:col-span-2 lg:col-span-3">
          Invite a public team member
        </h2>
        <label className="text-sm text-ink">
          Public team member
          <select
            required
            value={memberId}
            onChange={(event) => {
              setMemberId(event.target.value);
              setEmail("");
            }}
            className="mt-1 block h-11 w-full rounded-xl border border-line bg-paper px-3"
          >
            <option value="" disabled>
              Select a public team member
            </option>
            {candidates.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name} · {member.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-ink">
          Invitation email
          <input
            required
            type="email"
            maxLength={254}
            value={email || selectedMember?.email || ""}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 block h-11 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
        <label className="text-sm text-ink">
          Role
          <select
            value={role}
            onChange={(event) => setRole(event.target.value)}
            className="mt-1 block h-11 w-full rounded-xl border border-line bg-paper px-3"
          >
            <option value="member">Member</option>
            <option value="core">Core</option>
            <option value="lead">Lead</option>
          </select>
        </label>
        <div className="flex items-end">
          <button
            disabled={busy || candidates.length === 0 || !memberId}
            className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-60"
          >
            {busy ? "Working…" : "Send invitation"}
          </button>
        </div>
      </form>
      {candidates.length === 0 && (
        <p className="rounded-xl border border-line bg-card p-4 text-sm text-mute">
          There are no visible public team entries available to invite. Add or
          publish the team entry from Manage team first.
        </p>
      )}{" "}
      {notice && (
        <p
          role="status"
          className="rounded-xl border border-line bg-card px-4 py-3 text-sm text-ink"
        >
          {notice}
        </p>
      )}
      <div className="grid gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-sm">
          Search
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name or email"
            className="mt-1 block h-10 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
        <label className="text-sm">
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="mt-1 block h-10 w-full rounded-xl border border-line bg-paper px-3"
          >
            <option value="all">All statuses</option>
            {[
              "pending",
              "sent",
              "failed",
              "expired",
              "revoked",
              "redeemed",
              "superseded",
            ].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Platform
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="mt-1 block h-10 w-full rounded-xl border border-line bg-paper px-3"
          >
            <option value="all">All platforms</option>
            <option value="gdg">GDG</option>
          </select>
        </label>
        <label className="text-sm">
          Created from
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 block h-10 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
        <label className="text-sm">
          Created to
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1 block h-10 w-full rounded-xl border border-line bg-paper px-3"
          />
        </label>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
          <thead className="bg-wash text-xs uppercase tracking-wide text-mute">
            <tr>
              {[
                "Member",
                "Platform",
                "Status",
                "Delivery",
                "Created",
                "Expires",
                "Redeemed",
                "Actions",
              ].map((item) => (
                <th key={item} className="px-4 py-3 font-semibold">
                  {item}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((row) => (
              <tr key={row.id} className="align-top">
                <td className="px-4 py-4">
                  <p className="font-semibold text-ink">{row.name}</p>
                  <p className="text-xs text-mute">{row.email}</p>
                  <p className="mt-1 text-xs text-mute">{row.title}</p>
                </td>
                <td className="px-4 py-4">{row.platform}</td>
                <td className="px-4 py-4 capitalize">{row.status}</td>
                <td className="px-4 py-4 capitalize">{row.delivery}</td>
                <td className="whitespace-nowrap px-4 py-4">
                  {date(row.createdAt)}
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  {date(row.expiresAt)}
                </td>
                <td className="whitespace-nowrap px-4 py-4">
                  {date(row.redeemedAt)}
                </td>
                <td className="px-4 py-4">
                  <div className="flex gap-2">
                    <button
                      disabled={busy || row.status === "redeemed"}
                      onClick={() => void reissue(row)}
                      className="rounded-full border border-line px-3 py-1.5"
                    >
                      Reissue
                    </button>
                    <button
                      disabled={
                        busy ||
                        ["redeemed", "revoked", "superseded"].includes(
                          row.status,
                        )
                      }
                      onClick={() => void revoke(row)}
                      className="rounded-full border border-line px-3 py-1.5 text-gred"
                    >
                      Revoke
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="p-8 text-center text-mute">
            No invitations match these filters.
          </p>
        )}
      </div>
      <p className="text-xs text-mute">
        Filters and search apply to the current page of up to 100 invitations.
      </p>
    </section>
  );
}
