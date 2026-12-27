"use client";

import { useMemo, useState } from "react";
import type { TaskPriority, TaskStatus, TeamTask } from "@/lib/tasks";

type AssignmentRow = {
  taskId: string;
  title: string;
  dueDate: string;
  uid: string;
  name: string;
  department: string;
  status: TaskStatus;
  priority: TaskPriority;
};

const statusLabels: Record<string, string> = {
  assigned: "Assigned",
  accepted: "Accepted",
  "in-progress": "In progress",
  "under-review": "Awaiting review",
  "revision-required": "Revision required",
  completed: "Completed",
  cancelled: "Cancelled",
};
const statusColors: Record<string, string> = {
  assigned: "border-gblue",
  accepted: "border-gyellow",
  "in-progress": "border-gyellow",
  "under-review": "border-gblue",
  "revision-required": "border-gred",
  completed: "border-ggreen",
  cancelled: "border-line",
};
const priorityColors: Record<TaskPriority, string> = {
  low: "bg-gblue",
  medium: "bg-gyellow",
  high: "bg-gred",
  urgent: "bg-gred",
};
const pageSize = 50;
const today = () => new Date().toISOString().slice(0, 10);
const isOverdue = (row: AssignmentRow, currentDate: string) =>
  Boolean(row.dueDate) &&
  row.dueDate < currentDate &&
  !["completed", "cancelled"].includes(row.status);
const displayDate = (date: string) =>
  date ? new Date(`${date}T00:00:00`).toLocaleDateString() : "—";
const labelForStatus = (status: string) =>
  statusLabels[status] ?? status.replaceAll("-", " ");

export default function ProductivityDashboard({
  totals,
  rows,
  upcoming,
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
  rows: AssignmentRow[];
  upcoming: Pick<TeamTask, "id" | "title" | "dueDate" | "priority">[];
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [department, setDepartment] = useState("all");
  const [priority, setPriority] = useState("all");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const currentDate = today();
  const departments = useMemo(
    () => [...new Set(rows.map((row) => row.department))].sort((a, b) => a.localeCompare(b)),
    [rows],
  );
  const filtered = useMemo(
    () =>
      rows.filter(
        (row) =>
          `${row.title} ${row.name} ${row.department}`
            .toLowerCase()
            .includes(search.toLowerCase()) &&
          (status === "all" || row.status === status) &&
          (department === "all" || row.department === department) &&
          (priority === "all" || row.priority === priority) &&
          (!overdueOnly || isOverdue(row, currentDate)),
      ),
    [rows, search, status, department, priority, overdueOnly, currentDate],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const shown = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const workload = useMemo(() => {
    const members = new Map<
      string,
      { uid: string; name: string; department: string; assigned: number; inProgress: number; review: number; completed: number }
    >();
    for (const row of filtered) {
      const current = members.get(row.uid) ?? {
        uid: row.uid,
        name: row.name,
        department: row.department,
        assigned: 0,
        inProgress: 0,
        review: 0,
        completed: 0,
      };
      current.assigned += 1;
      if (["accepted", "in-progress", "revision-required"].includes(row.status))
        current.inProgress += 1;
      if (row.status === "under-review") current.review += 1;
      if (row.status === "completed") current.completed += 1;
      members.set(row.uid, current);
    }
    return [...members.values()].sort(
      (a, b) => a.name.localeCompare(b.name) || a.uid.localeCompare(b.uid),
    );
  }, [filtered]);

  function applyTile(nextStatus: string) {
    setPage(1);
    if (nextStatus === "overdue") {
      setOverdueOnly(true);
      setStatus("all");
      return;
    }
    setOverdueOnly(false);
    setStatus(nextStatus);
  }

  const tiles = [
    { label: "Tasks in page", value: totals.total, status: "all", color: "border-gblue" },
    { label: "Assigned", value: totals.assigned, status: "assigned", color: "border-line" },
    { label: "In progress", value: totals.inProgress, status: "in-progress", color: "border-gyellow" },
    { label: "Awaiting review", value: totals.underReview, status: "under-review", color: "border-gblue" },
    { label: "Completed", value: totals.completed, status: "completed", color: "border-ggreen" },
    { label: "Overdue assignments", value: totals.overdue, status: "overdue", color: "border-gred" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map((tile) => {
          const pressed = tile.status === "overdue" ? overdueOnly : status === tile.status && !overdueOnly;
          return (
            <button
              key={tile.label}
              type="button"
              aria-pressed={pressed}
              onClick={() => applyTile(tile.status)}
              className={`rounded-2xl border border-line border-t-4 ${tile.color} bg-card p-4 text-left transition-shadow hover:shadow-sm aria-pressed:ring-2 aria-pressed:ring-gblue`}
            >
              <span className="block text-xs font-medium text-mute">{tile.label}</span>
              <span className="mt-1 block text-2xl font-semibold text-ink">{tile.value}</span>
            </button>
          );
        })}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]">
        <div className="min-w-0 space-y-4">
          <section className="grid gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-xs font-medium text-mute">
              Search task or member
              <input
                value={search}
                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                placeholder="Task or member name"
                className="mt-1.5 h-10 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink"
              />
            </label>
            <label className="text-xs font-medium text-mute">
              Status
              <select value={status} onChange={(event) => { setStatus(event.target.value); setOverdueOnly(false); setPage(1); }} className="mt-1.5 h-10 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink">
                <option value="all">All statuses</option>
                {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-mute">
              Department
              <select value={department} onChange={(event) => { setDepartment(event.target.value); setPage(1); }} className="mt-1.5 h-10 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink">
                <option value="all">All departments</option>
                {departments.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-mute">
              Priority
              <select value={priority} onChange={(event) => { setPriority(event.target.value); setPage(1); }} className="mt-1.5 h-10 w-full rounded-xl border border-line bg-paper px-3 text-sm text-ink">
                <option value="all">All priorities</option>
                {Object.keys(totals.priority).map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
              </select>
            </label>
          </section>

          <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-ink">Workload by member</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="text-xs uppercase text-mute"><tr><th className="py-3">Member</th><th>Department</th><th>Assignments</th><th>In progress</th><th>Review</th><th>Completed</th></tr></thead>
                <tbody className="divide-y divide-line">{workload.map((row) => <tr key={row.uid}><td className="py-3 font-medium text-ink">{row.name}</td><td className="text-mute">{row.department}</td><td>{row.assigned}</td><td>{row.inProgress}</td><td>{row.review}</td><td>{row.completed}</td></tr>)}</tbody>
              </table>
              {workload.length === 0 && <p className="py-8 text-center text-sm text-mute">No workload matches these filters.</p>}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h2 className="text-lg font-semibold text-ink">Assignments</h2><p className="mt-1 text-xs text-mute">Showing {shown.length} of {filtered.length} assignments on this task page.</p></div>
              {overdueOnly && <span className="rounded-full bg-gred/10 px-3 py-1 text-xs font-semibold text-gred">Overdue only</span>}
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="text-xs uppercase text-mute"><tr><th className="py-3">Task</th><th>Member</th><th>Department</th><th>Status</th><th>Priority</th><th>Due date</th></tr></thead>
                <tbody className="divide-y divide-line">{shown.map((row) => <tr key={`${row.taskId}-${row.uid}`}><td className="max-w-64 py-3 font-medium text-ink"><span className="block truncate" title={row.title}>{row.title}</span></td><td>{row.name}</td><td className="text-mute">{row.department}</td><td><span className="capitalize">{labelForStatus(row.status)}</span></td><td className="capitalize">{row.priority}</td><td className={isOverdue(row, currentDate) ? "font-medium text-gred" : "text-mute"}>{displayDate(row.dueDate)}{isOverdue(row, currentDate) && <span className="ml-1 text-xs">Overdue</span>}</td></tr>)}</tbody>
              </table>
              {shown.length === 0 && <p className="py-8 text-center text-sm text-mute">No assignments match these filters on this task page.</p>}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm">
              <button type="button" disabled={safePage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-full border border-line px-4 py-2 text-ink disabled:opacity-40">Previous</button>
              <span className="text-mute">Page {safePage} of {pageCount}</span>
              <button type="button" disabled={safePage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} className="rounded-full border border-line px-4 py-2 text-ink disabled:opacity-40">Next</button>
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-ink">Upcoming deadlines</h2>
            <div className="mt-3 divide-y divide-line">
              {upcoming.map((task) => <div key={task.id} className="flex flex-col gap-1 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between"><span className="font-medium text-ink">{task.title}</span><span className="shrink-0 text-xs capitalize text-mute">{displayDate(task.dueDate)} · {task.priority}</span></div>)}
              {upcoming.length === 0 && <p className="py-5 text-sm text-mute">No upcoming task deadlines on this page.</p>}
            </div>
          </section>
          <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-ink">Priority</h2>
            <div className="mt-4 space-y-4">
              {Object.entries(totals.priority).map(([label, count]) => {
                const percent = totals.total ? Math.round((count / totals.total) * 100) : 0;
                const color = priorityColors[label as TaskPriority] ?? "bg-gblue";
                return <div key={label}><div className="mb-1 flex items-center justify-between text-sm"><span className="capitalize text-ink">{label}</span><span className="text-mute">{count}</span></div><div className="h-2 overflow-hidden rounded-full bg-wash"><div className={`h-full rounded-full ${color}`} style={{ width: `${percent}%` }} /></div></div>;
              })}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
