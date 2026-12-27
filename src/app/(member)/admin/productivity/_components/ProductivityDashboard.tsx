"use client";
import { useMemo, useState } from "react";
import type { TaskStatus } from "@/lib/tasks";

type Row = {
  uid: string;
  name: string;
  department: string;
  status: TaskStatus;
  priority: string;
};
export default function ProductivityDashboard({
  totals,
  rows,
}: {
  totals: {
    total: number;
    assigned: number;
    inProgress: number;
    underReview: number;
    completed: number;
    overdue: number;
    priority: Record<string, number>;
    status: Record<string, number>;
  };
  rows: Row[];
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [department, setDepartment] = useState("all");
  const [priority, setPriority] = useState("all");
  const [page, setPage] = useState(1);
  const departments = [...new Set(rows.map((row) => row.department))].sort();
  const filtered = useMemo(
    () =>
      rows.filter(
        (row) =>
          `${row.name} ${row.department}`
            .toLowerCase()
            .includes(search.toLowerCase()) &&
          (status === "all" || row.status === status) &&
          (department === "all" || row.department === department) &&
          (priority === "all" || row.priority === priority),
      ),
    [rows, search, status, department, priority],
  );
  const shown = filtered.slice((page - 1) * 20, page * 20);
  const workload = [
    ...rows
      .reduce((map, row) => {
        const current = map.get(row.uid) ?? {
          uid: row.uid,
          name: row.name,
          department: row.department,
          assigned: 0,
          inProgress: 0,
          review: 0,
          completed: 0,
        };
        current.assigned += 1;
        if (row.status === "in-progress" || row.status === "revision-required")
          current.inProgress += 1;
        if (row.status === "under-review") current.review += 1;
        if (row.status === "completed") current.completed += 1;
        map.set(row.uid, current);
        return map;
      }, new Map<string, { uid: string; name: string; department: string; assigned: number; inProgress: number; review: number; completed: number }>())
      .values(),
  ];
  const cards = [
    ["Tasks in page", totals.total],
    ["Assigned", totals.assigned],
    ["In progress", totals.inProgress],
    ["Awaiting review", totals.underReview],
    ["Completed", totals.completed],
    ["Overdue assignments", totals.overdue],
  ] as const;
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value]) => (
          <article
            key={label}
            className="rounded-2xl border border-line bg-card p-4"
          >
            <p className="text-sm text-mute">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-ink">{value}</p>
          </article>
        ))}
      </div>
      <section className="space-y-4 rounded-2xl border border-line bg-card p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Task and workload breakdown</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-medium">
            Search
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Status
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            >
              <option value="all">All</option>
              {Object.keys(totals.status).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Department
            <select
              value={department}
              onChange={(event) => {
                setDepartment(event.target.value);
                setPage(1);
              }}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            >
              <option value="all">All</option>
              {departments.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Priority
            <select
              value={priority}
              onChange={(event) => {
                setPriority(event.target.value);
                setPage(1);
              }}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            >
              <option value="all">All</option>
              {Object.keys(totals.priority).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(totals.priority).map(([label, count]) => (
            <p
              key={label}
              className="rounded-xl bg-wash p-3 text-sm capitalize"
            >
              {label}: <strong>{count}</strong>
            </p>
          ))}
        </div>
        <h3 className="pt-2 font-semibold">Workload by member</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="text-xs uppercase text-mute">
              <tr>
                <th className="py-3">Member</th>
                <th>Department</th>
                <th>Assignments</th>
                <th>In progress</th>
                <th>Review</th>
                <th>Completed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {workload.map((row) => (
                <tr key={row.uid}>
                  <td className="py-3 font-medium">{row.name}</td>
                  <td>{row.department}</td>
                  <td>{row.assigned}</td>
                  <td>{row.inProgress}</td>
                  <td>{row.review}</td>
                  <td>{row.completed}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {workload.length === 0 && (
            <p className="py-8 text-center text-sm text-mute">
              No assignments on this task page.
            </p>
          )}
        </div>
        <h3 className="pt-2 font-semibold">Assignments</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="text-xs uppercase text-mute">
              <tr>
                <th className="py-3">Member</th>
                <th>Department</th>
                <th>Status</th>
                <th>Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((row, index) => (
                <tr key={`${row.uid}-${index}`}>
                  <td className="py-3 font-medium">{row.name}</td>
                  <td>{row.department}</td>
                  <td className="capitalize">{row.status}</td>
                  <td className="capitalize">{row.priority}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && (
            <p className="py-8 text-center text-sm text-mute">
              No assignments match the current filters on this task page.
            </p>
          )}
        </div>
        {filtered.length > 20 && (
          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
              className="rounded-full border border-line px-4 py-2 disabled:opacity-50"
            >
              Previous
            </button>
            <span>
              Page {page} of {Math.ceil(filtered.length / 20)}
            </span>
            <button
              type="button"
              disabled={page >= Math.ceil(filtered.length / 20)}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-full border border-line px-4 py-2 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
