"use client";
import { useMemo, useState } from "react";
import { setRegistrationStatus } from "../actions";
type Row = {
  uid: string;
  name?: string;
  email?: string;
  enrollmentNo?: string;
  course?: string;
  branch?: string;
  year?: number;
  status?: string;
  registeredAt?: string;
};
export default function RegistrationsTable({
  rows,
  eventId,
}: {
  rows: Row[];
  eventId: string;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [notice, setNotice] = useState("");
  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          `${r.name} ${r.email} ${r.enrollmentNo}`
            .toLowerCase()
            .includes(search.toLowerCase()) &&
          (status === "all" || r.status === status),
      ),
    [rows, search, status],
  );
  async function update(uid: string, next: string) {
    try {
      await setRegistrationStatus(eventId, uid, next);
      setNotice("Registration updated.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Update failed.");
    }
  }
  function csv() {
    const cols = [
      "name",
      "email",
      "enrollmentNo",
      "course",
      "branch",
      "year",
      "status",
      "registeredAt",
    ] as const;
    const quote = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const data = [
      cols.join(","),
      ...filtered.map((r) => cols.map((c) => quote(r[c])).join(",")),
    ].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([data], { type: "text/csv" }));
    link.download = "event-registrations.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return (
    <section className="rounded-2xl border border-border bg-white p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          aria-label="Search registrations"
          placeholder="Search name, email or enrollment"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-border px-3 py-2.5"
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-border px-3 py-2.5"
        >
          <option value="all">All statuses</option>
          {[
            "registered",
            "waitlisted",
            "pending",
            "approved",
            "rejected",
            "cancelled",
            "attended",
            "no_show",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button
          onClick={csv}
          className="rounded-full border border-border px-4 py-2"
        >
          Export CSV
        </button>
      </div>
      {notice && (
        <p role="status" className="mt-3 text-sm text-gblue">
          {notice}
        </p>
      )}
      <div className="mt-5 overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-wash">
            <tr>
              {[
                "Name",
                "Email",
                "Enrollment",
                "Course / branch",
                "Year",
                "Status",
                "Registered",
                "Actions",
              ].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.uid} className="border-t border-border">
                <td className="px-4 py-3">{r.name}</td>
                <td className="px-4 py-3">{r.email}</td>
                <td className="px-4 py-3">{r.enrollmentNo}</td>
                <td className="px-4 py-3">
                  {r.course} / {r.branch}
                </td>
                <td className="px-4 py-3">{r.year}</td>
                <td className="px-4 py-3">{r.status}</td>
                <td className="px-4 py-3">
                  {r.registeredAt
                    ? new Date(r.registeredAt).toLocaleString("en-IN")
                    : "—"}
                </td>
                <td className="px-4 py-3">
                  <select
                    aria-label={`Update ${r.name} status`}
                    value={r.status ?? "registered"}
                    onChange={(e) => void update(r.uid, e.target.value)}
                    className="rounded-lg border border-border p-2"
                  >
                    {[
                      "registered",
                      "waitlisted",
                      "pending",
                      "approved",
                      "rejected",
                      "cancelled",
                      "attended",
                      "no_show",
                    ].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <p className="p-8 text-center text-mute">No registrations found.</p>
        )}
      </div>
    </section>
  );
}
