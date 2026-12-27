"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { TaskAssignment, TeamTask } from "@/lib/tasks";

type TaskRow = {
  task: TeamTask;
  assignment: TaskAssignment | null;
};

const FILTERS = [
  { value: "all", label: "All" },
  { value: "assigned", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "in-progress", label: "In progress" },
  { value: "under-review", label: "Awaiting review" },
  { value: "revision-required", label: "Needs revision" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
] as const;

const STATUS_STYLES: Record<string, string> = {
  assigned: "bg-gblue/10 text-gblue",
  accepted: "bg-gblue/10 text-gblue",
  "in-progress": "bg-gyellow/20 text-ink",
  "under-review": "bg-gyellow/20 text-ink",
  "revision-required": "bg-gred/10 text-gred",
  completed: "bg-ggreen/10 text-ggreen",
  cancelled: "bg-wash text-mute",
};

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    assigned: "Pending",
    accepted: "Accepted",
    "in-progress": "In progress",
    "under-review": "Awaiting review",
    "revision-required": "Needs revision",
    completed: "Completed",
    cancelled: "Cancelled",
  };
  return labels[status] ?? status;
}

function todayAsIsoDate() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function formatDueDate(value: string) {
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function taskAction(row: TaskRow) {
  if (!row.assignment) return "Manage task";
  if (
    row.assignment.status === "assigned" ||
    row.assignment.status === "accepted"
  )
    return "Start task";
  if (["in-progress", "revision-required"].includes(row.assignment.status))
    return "Send for review";
  if (row.assignment.status === "under-review") return "View review";
  return "View task";
}

export default function AssignedTaskList({ tasks }: { tasks: TaskRow[] }) {
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const today = todayAsIsoDate();
  const countFor = (filter: string) =>
    filter === "all"
      ? tasks.length
      : tasks.filter(
          (row) => (row.assignment?.status ?? row.task.status) === filter,
        ).length;
  const visibleTasks = useMemo(
    () =>
      tasks.filter(
        (row) =>
          activeFilter === "all" ||
          (row.assignment?.status ?? row.task.status) === activeFilter,
      ),
    [activeFilter, tasks],
  );

  return (
    <section aria-label="Assigned tasks" className="space-y-4">
      <div className="flex flex-wrap gap-2" aria-label="Filter tasks by status">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            aria-pressed={activeFilter === filter.value}
            onClick={() => setActiveFilter(filter.value)}
            className={`rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${activeFilter === filter.value ? "border-gblue bg-gblue/10 text-gblue" : "border-line bg-card text-mute hover:bg-wash"}`}
          >
            {filter.label} ({countFor(filter.value)})
          </button>
        ))}
      </div>
      <p className="text-xs text-mute">
        Showing {visibleTasks.length} of {tasks.length} tasks on this page.
      </p>
      <div className="space-y-3" aria-live="polite">
        {visibleTasks.map((row) => {
          const { task, assignment } = row;
          const status = assignment?.status ?? task.status;
          const overdue =
            Boolean(task.dueDate) &&
            task.dueDate < today &&
            !["completed", "cancelled", "under-review"].includes(status);

          return (
            <article
              key={task.id}
              className="rounded-2xl border border-line bg-card p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLES[status] ?? "bg-wash text-mute"}`}
                    >
                      {statusLabel(status)}
                    </span>
                    {overdue && (
                      <span className="rounded-full bg-gred/10 px-3 py-1 text-xs font-semibold text-gred">
                        Overdue
                      </span>
                    )}
                    <span className="rounded-full bg-wash px-3 py-1 text-xs font-medium capitalize text-mute">
                      {task.priority} priority
                    </span>
                  </div>
                  <h2 className="mt-3 text-lg font-bold text-ink">
                    {task.title}
                  </h2>
                  <p className="mt-1 text-sm text-mute">
                    {task.category}
                    {task.project ? ` - ${task.project}` : ""}
                  </p>
                  {task.description && (
                    <p className="mt-3 max-w-2xl text-sm leading-6 text-mute">
                      {task.description}
                    </p>
                  )}
                </div>
                <div className="text-sm text-mute sm:text-right">
                  <p className="font-medium text-ink">
                    {task.dueDate ? formatDueDate(task.dueDate) : "No due date"}
                  </p>
                  <p className="mt-1">Due date</p>
                </div>
              </div>
              {assignment && (
                <div
                  className="mt-4 h-2 overflow-hidden rounded-full bg-wash"
                  role="progressbar"
                  aria-label={`${task.title} progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={assignment.progress}
                >
                  <div
                    className="h-full rounded-full bg-gblue"
                    style={{ width: `${assignment.progress}%` }}
                  />
                </div>
              )}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <span className="text-xs text-mute">
                  {assignment
                    ? `${assignment.progress}% complete`
                    : "Team task"}
                </span>
                <Link
                  href={`/team/tasks/${task.id}`}
                  className="inline-flex min-h-10 items-center rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue hover:opacity-90"
                >
                  {taskAction(row)}
                </Link>
              </div>
            </article>
          );
        })}
        {visibleTasks.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line bg-card px-6 py-10 text-center">
            <h2 className="font-semibold text-ink">
              {tasks.length ? "No tasks in this filter" : "No assigned tasks"}
            </h2>
            <p className="mt-2 text-sm text-mute">
              {tasks.length
                ? "Choose All to see your tasks across every status."
                : "New assignments will appear here."}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
