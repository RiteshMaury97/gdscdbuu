"use client";
import { useState } from "react";
import {
  getSessionsAction,
  revokeAllSessionsAction,
  revokeSessionAction,
} from "./actions";
type SessionRow = {
  idHash: string;
  uid: string;
  platform: string;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  absoluteExpiresAt: number;
  name: string;
  email: string;
};
const stamp = (value: number) => new Date(value).toLocaleString();
const inputClass =
  "w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm text-ink";
export default function SessionSearch() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  async function search(form: FormData) {
    setBusy(true);
    setHasSearched(true);
    try {
      setSessions(await getSessionsAction(form));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-5 rounded-2xl border border-line bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-xl font-semibold">Active sessions</h2>
        <p className="mt-1 text-sm text-mute">
          Find a member and review or revoke their server-side sessions.
        </p>
      </div>
      <form
        action={search}
        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(200px,0.6fr)_auto] sm:items-end"
      >
        <label className="grid gap-1.5 text-sm">
          Member UID or exact email
          <input
            name="term"
            required
            placeholder="Enter full UID or email"
            className={inputClass}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          Platform
          <select name="platform" className={inputClass}>
            <option value="">All platforms</option>
            <option value="gdg">GDG</option>
            <option value="awsSbgl">AWS Student Builder Group</option>
            <option value="broker">Broker</option>
          </select>
        </label>
        <button
          disabled={busy}
          className="min-h-10 rounded-full bg-gblue px-5 py-2 text-sm font-medium text-on-blue disabled:opacity-60"
        >
          Search
        </button>
      </form>
      {sessions.map((session) => (
        <article
          key={session.idHash}
          className="rounded-2xl border border-line p-4 text-sm sm:p-5"
        >
          <p className="font-medium">
            {session.name || session.email} · {session.platform}
          </p>
          <p className="mt-1 text-mute">
            Created {stamp(session.createdAt)} · Active{" "}
            {stamp(session.lastActivityAt)} · Expires {stamp(session.expiresAt)}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <form action={revokeSessionAction}>
              <input type="hidden" name="idHash" value={session.idHash} />
              <button className="min-h-9 rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:bg-wash">
                Revoke session
              </button>
            </form>
            <form action={revokeAllSessionsAction}>
              <input type="hidden" name="uid" value={session.uid} />
              <button className="min-h-9 rounded-full border border-line px-3 py-1.5 text-xs font-medium hover:bg-wash">
                Revoke all for member
              </button>
            </form>
          </div>
        </article>
      ))}
      {sessions.length === 0 && (
        <p
          role="status"
          className="rounded-xl bg-wash px-4 py-8 text-center text-sm text-mute"
        >
          {busy
            ? "Searching sessions…"
            : hasSearched
              ? "No active sessions found for this member and platform."
              : "Search by a full Firebase UID or exact email."}
        </p>
      )}
    </section>
  );
}
