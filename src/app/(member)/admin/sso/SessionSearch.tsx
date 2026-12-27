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
export default function SessionSearch() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [busy, setBusy] = useState(false);
  async function search(form: FormData) {
    setBusy(true);
    try {
      setSessions(await getSessionsAction(form));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 rounded-2xl border border-line bg-card p-5">
      <h2 className="text-xl font-semibold">Active sessions</h2>
      <form action={search} className="flex flex-wrap gap-3">
        <label className="grid gap-1 text-sm">
          Member UID or exact email
          <input
            name="term"
            required
            className="rounded-xl border border-line bg-card px-3 py-2"
          />
        </label>
        <label className="grid gap-1 text-sm">
          Platform
          <select
            name="platform"
            className="rounded-xl border border-line bg-card px-3 py-2"
          >
            <option value="">All platforms</option>
            <option value="gdg">GDG</option>
            <option value="awsSbgl">AWS Student Builder Group</option>
            <option value="broker">Broker</option>
          </select>
        </label>
        <button
          disabled={busy}
          className="self-end rounded-full bg-gblue px-5 py-2 text-on-blue"
        >
          Search
        </button>
      </form>
      {sessions.map((session) => (
        <article
          key={session.idHash}
          className="rounded-xl border border-line p-4 text-sm"
        >
          <p className="font-medium">
            {session.name || session.email} · {session.platform}
          </p>
          <p className="mt-1 text-mute">
            Created {stamp(session.createdAt)} · Active{" "}
            {stamp(session.lastActivityAt)} · Expires {stamp(session.expiresAt)}
          </p>
          <div className="mt-3 flex gap-2">
            <form action={revokeSessionAction}>
              <input type="hidden" name="idHash" value={session.idHash} />
              <button className="rounded-full border border-line px-3 py-1">
                Revoke session
              </button>
            </form>
            <form action={revokeAllSessionsAction}>
              <input type="hidden" name="uid" value={session.uid} />
              <button className="rounded-full border border-line px-3 py-1">
                Revoke all for member
              </button>
            </form>
          </div>
        </article>
      ))}
      {!busy && sessions.length === 0 && (
        <p className="text-mute">
          Search by a full Firebase UID or exact email.
        </p>
      )}
    </section>
  );
}
