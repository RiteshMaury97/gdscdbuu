"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import type { PersonalTodo, TaskPriority, TaskStatus } from "@/lib/tasks";
import {
  deletePersonalTodoAction,
  savePersonalTodoAction,
  togglePersonalTodoAction,
} from "@/app/(member)/tasks.actions";

type OverviewTask = {
  id: string;
  title: string;
  dueDate: string;
  priority: TaskPriority;
  status: Exclude<TaskStatus, "draft">;
  updatedAt: string;
};
type OverviewActivity = {
  id: string;
  taskId: string;
  title: string;
  action: string;
  createdAt: string;
};
type StatusFilter =
  | "all"
  | "assigned"
  | "in-progress"
  | "under-review"
  | "completed"
  | "overdue";
type DueFilter = "all" | "7" | "30";

const STATUS_LABELS: Record<string, string> = {
  assigned: "Assigned",
  accepted: "Accepted",
  "in-progress": "In progress",
  "under-review": "Awaiting review",
  "revision-required": "Revision required",
  completed: "Completed",
  cancelled: "Cancelled",
};
function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function formatDate(value: string) {
  if (!value) return "No deadline";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function formatActivityDate(value: string) {
  if (!value) return "Recently";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Recently"
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function isOverdue(task: OverviewTask, today: string) {
  return (
    Boolean(task.dueDate) &&
    task.dueDate < today &&
    !["completed", "cancelled"].includes(task.status)
  );
}

function taskMatches(task: OverviewTask, filter: StatusFilter, today: string) {
  if (filter === "all") return true;
  if (filter === "overdue") return isOverdue(task, today);
  if (filter === "assigned")
    return ["assigned", "accepted"].includes(task.status);
  if (filter === "in-progress")
    return ["in-progress", "revision-required"].includes(task.status);
  return task.status === filter;
}

const statusLabel = (status: string) =>
  STATUS_LABELS[status] ?? status.replaceAll("-", " ");

export default function ProductivityOverview({
  tasks,
  activity,
  todos: initialTodos,
}: {
  tasks: OverviewTask[];
  activity: OverviewActivity[];
  todos: PersonalTodo[];
}) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [dueFilter, setDueFilter] = useState<DueFilter>("all");
  const [search, setSearch] = useState("");
  const [todoText, setTodoText] = useState("");
  const [todos] = useState(initialTodos);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const today = todayKey();

  const counts = useMemo(
    () => ({
      all: tasks.length,
      assigned: tasks.filter((task) =>
        ["assigned", "accepted"].includes(task.status),
      ).length,
      "in-progress": tasks.filter((task) =>
        ["in-progress", "revision-required"].includes(task.status),
      ).length,
      "under-review": tasks.filter((task) => task.status === "under-review")
        .length,
      completed: tasks.filter((task) => task.status === "completed").length,
      overdue: tasks.filter((task) => isOverdue(task, today)).length,
    }),
    [tasks, today],
  );

  const filteredTasks = useMemo(
    () =>
      tasks.filter((task) => {
        const queryMatch = task.title
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        const statusMatch = taskMatches(task, filter, today);
        const dueMatch =
          dueFilter === "all" ||
          Boolean(
            task.dueDate &&
            task.dueDate >= today &&
            task.dueDate <= addDays(today, Number(dueFilter)),
          );
        return queryMatch && statusMatch && dueMatch;
      }),
    [tasks, search, filter, dueFilter, today],
  );

  const upcoming = useMemo(
    () =>
      tasks
        .filter(
          (task) =>
            task.dueDate >= today &&
            !["completed", "cancelled"].includes(task.status),
        )
        .sort((first, second) => first.dueDate.localeCompare(second.dueDate))
        .slice(0, 5),
    [tasks, today],
  );
  const breakdown = [
    { label: "Assigned", count: counts.assigned, color: "bg-gyellow" },
    { label: "In progress", count: counts["in-progress"], color: "bg-gblue" },
    {
      label: "Awaiting review",
      count: counts["under-review"],
      color: "bg-gred",
    },
    { label: "Completed", count: counts.completed, color: "bg-ggreen" },
  ];

  async function run(work: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await work();
      setMessage(success);
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not update your todo.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function addTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = todoText.trim();
    if (!title) return;
    await run(
      () =>
        savePersonalTodoAction({
          title,
          description: "",
          category: "other",
          priority: "medium",
          dueDate: "",
        }),
      "Todo added.",
    );
  }

  function exportCsv() {
    const cell = (raw: unknown) => {
      let value = String(raw ?? "");
      if (/^[=+\-@]/.test(value)) value = `'${value}`;
      return `"${value.replaceAll('"', '""')}"`;
    };
    const rows = [
      ["type", "title", "status", "due date"],
      ...tasks.map((task) => [
        "Assignment",
        task.title,
        statusLabel(task.status),
        task.dueDate,
      ]),
      ...todos.map((todo) => [
        "Personal todo",
        todo.title,
        todo.completed ? "Completed" : "Open",
        todo.dueDate,
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob([rows.map((row) => row.map(cell).join(",")).join("\n")], {
        type: "text/csv",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "productivity-overview.csv";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const tiles: {
    key: StatusFilter;
    label: string;
    value: number;
    accent: string;
  }[] = [
    {
      key: "all",
      label: "Assigned tasks",
      value: counts.all,
      accent: "border-t-gblue",
    },
    {
      key: "assigned",
      label: "Pending",
      value: counts.assigned,
      accent: "border-t-gyellow",
    },
    {
      key: "in-progress",
      label: "In progress",
      value: counts["in-progress"],
      accent: "border-t-gblue",
    },
    {
      key: "under-review",
      label: "Awaiting review",
      value: counts["under-review"],
      accent: "border-t-gred",
    },
    {
      key: "completed",
      label: "Completed",
      value: counts.completed,
      accent: "border-t-ggreen",
    },
    {
      key: "overdue",
      label: "Overdue",
      value: counts.overdue,
      accent: "border-t-gred",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-mute">
          {tasks.length} active team assignment{tasks.length === 1 ? "" : "s"}{" "}
          across all pages
        </p>
        <button
          type="button"
          onClick={exportCsv}
          className="min-h-10 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-wash"
        >
          Export CSV
        </button>
      </div>

      <section
        aria-label="Assignment status filters"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"
      >
        {tiles.map((tile) => (
          <button
            key={tile.key}
            type="button"
            aria-pressed={filter === tile.key}
            onClick={() =>
              setFilter((current) =>
                current === tile.key && tile.key !== "all" ? "all" : tile.key,
              )
            }
            className={`rounded-2xl border border-line border-t-4 ${tile.accent} bg-card p-4 text-left transition-shadow hover:shadow-sm aria-pressed:ring-2 aria-pressed:ring-gblue`}
          >
            <span className="block text-xs font-medium text-mute">
              {tile.label}
            </span>
            <span className="mt-1 block text-2xl font-semibold text-ink">
              {tile.value}
            </span>
          </button>
        ))}
      </section>

      <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-ink">
            Assignment status breakdown
          </h2>
          <span className="text-xs text-mute">{tasks.length} total</span>
        </div>
        <div
          className="mt-3 flex h-3 overflow-hidden rounded-full bg-wash"
          role="img"
          aria-label={breakdown
            .map((item) => `${item.label}: ${item.count}`)
            .join(", ")}
        >
          {breakdown.map((item) => (
            <span
              key={item.label}
              className={item.color}
              style={{
                width: `${tasks.length ? (item.count / tasks.length) * 100 : 0}%`,
              }}
            />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          {breakdown.map((item) => (
            <span
              key={item.label}
              className="inline-flex items-center gap-2 text-xs text-mute"
            >
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-full ${item.color}`}
              />
              {item.label}: {item.count}
            </span>
          ))}
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-end gap-3">
              <label className="min-w-48 flex-1 text-sm font-medium text-ink">
                Search assignments
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Task title"
                  className="mt-1.5 h-11 w-full rounded-full border border-line bg-paper px-4 text-ink placeholder:text-mute"
                />
              </label>
              <label className="text-sm font-medium text-ink">
                Due date
                <select
                  value={dueFilter}
                  onChange={(event) =>
                    setDueFilter(event.target.value as DueFilter)
                  }
                  className="mt-1.5 h-11 rounded-full border border-line bg-paper px-4 text-ink"
                >
                  <option value="all">Any date</option>
                  <option value="7">Next 7 days</option>
                  <option value="30">Next 30 days</option>
                </select>
              </label>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-ink">Assignments</h2>
              <p className="text-xs text-mute">
                Showing {filteredTasks.length} of {tasks.length}
              </p>
            </div>
            <div className="mt-3 divide-y divide-line">
              {filteredTasks.map((task) => {
                const late = isOverdue(task, today);
                return (
                  <article
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/team/tasks/${task.id}`}
                        className="font-medium text-ink hover:text-gblue hover:underline"
                      >
                        {task.title}
                      </Link>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-mute">
                        <span className="capitalize">
                          {statusLabel(task.status)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">
                          {task.priority} priority
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={late ? "font-semibold text-gred" : ""}>
                          {late ? "Overdue · " : "Due "}
                          {formatDate(task.dueDate)}
                        </span>
                      </p>
                    </div>
                    <Link
                      href={`/team/tasks/${task.id}`}
                      className="inline-flex min-h-9 items-center rounded-full border border-line px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-wash"
                    >
                      Open task
                    </Link>
                  </article>
                );
              })}
              {!filteredTasks.length && (
                <p className="py-8 text-center text-sm text-mute">
                  No assignments match these filters.
                </p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  Personal todos
                </h2>
                <p className="mt-1 text-sm text-mute">
                  Private reminders that sync with your account.
                </p>
                <p className="mt-1 text-xs text-mute">
                  {todos.filter((todo) => !todo.completed).length} open · {todos.filter((todo) => todo.completed).length} completed
                </p>
              </div>
              <Link
                href="/team/todo"
                className="text-sm font-semibold text-gblue hover:underline"
              >
                Manage list
              </Link>
            </div>
            <form
              onSubmit={(event) => {
                void addTodo(event);
              }}
              className="mt-4 flex flex-wrap gap-2"
            >
              <label className="sr-only" htmlFor="productivity-todo">
                New todo
              </label>
              <input
                id="productivity-todo"
                value={todoText}
                onChange={(event) => setTodoText(event.target.value)}
                maxLength={140}
                placeholder="Add a personal todo"
                className="h-11 min-w-48 flex-1 rounded-full border border-line bg-paper px-4 text-ink placeholder:text-mute"
              />
              <button
                type="submit"
                disabled={busy || !todoText.trim()}
                className="min-h-11 rounded-full bg-gblue px-5 text-sm font-semibold text-on-blue disabled:opacity-50"
              >
                Add todo
              </button>
            </form>
            <div className="mt-2 divide-y divide-line">
              {todos.slice(0, 5).map((todo) => (
                <div
                  key={todo.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <label
                    className={`flex min-w-0 items-center gap-3 text-sm ${todo.completed ? "text-mute line-through" : "text-ink"}`}
                  >
                    <input
                      type="checkbox"
                      checked={todo.completed}
                      disabled={busy}
                      onChange={() =>
                        void run(
                          () =>
                            togglePersonalTodoAction(todo.id, !todo.completed),
                          todo.completed ? "Todo reopened." : "Todo completed.",
                        )
                      }
                      className="size-4 shrink-0 accent-gblue"
                    />
                    <span className="break-words">{todo.title}</span>
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      window.confirm("Remove this personal todo?") &&
                      void run(
                        () => deletePersonalTodoAction(todo.id),
                        "Todo removed.",
                      )
                    }
                    className="min-h-9 shrink-0 rounded-full border border-line px-3 text-xs font-semibold text-mute hover:bg-wash disabled:opacity-40"
                  >
                    Remove
                  </button>
                </div>
              ))}
              {!todos.length && (
                <p className="py-6 text-center text-sm text-mute">
                  No personal todos yet. Add one above to get started.
                </p>
              )}
              {todos.length > 5 && (
                <p className="pt-3 text-center text-xs text-mute">
                  Showing 5 of {todos.length}. Open your personal todo list to
                  see more.
                </p>
              )}
            </div>
            {message && (
              <p
                role="status"
                className="mt-3 rounded-xl bg-wash p-3 text-sm text-ink"
              >
                {message}
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-ink">
              Upcoming deadlines
            </h2>
            <div className="mt-3 divide-y divide-line">
              {upcoming.map((task) => (
                <Link
                  key={task.id}
                  href={`/team/tasks/${task.id}`}
                  className="flex flex-col gap-1 py-3 first:pt-0 hover:text-gblue sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="font-medium text-ink">{task.title}</span>
                  <span className="shrink-0 text-xs text-mute">
                    {formatDate(task.dueDate)}
                  </span>
                </Link>
              ))}
              {!upcoming.length && (
                <p className="py-5 text-sm text-mute">No upcoming deadlines.</p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-ink">
              Recent task activity
            </h2>
            <div className="mt-3 divide-y divide-line">
              {activity.slice(0, 5).map((item) => (
                <Link
                  key={item.id}
                  href={`/team/tasks/${item.taskId}`}
                  className="block py-3 first:pt-0 hover:bg-wash/50"
                >
                  <span className="block truncate text-sm font-medium text-ink">
                    {item.title}
                  </span>
                  <span className="mt-1 block text-xs capitalize text-mute">
                    {item.action.replaceAll("_", " ")}
                  </span>
                  <span className="mt-1 block text-xs text-mute">
                    {formatActivityDate(item.createdAt)}
                  </span>
                </Link>
              ))}
              {!activity.length && (
                <p className="py-5 text-sm text-mute">
                  No recent task activity.
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function addDays(value: string, count: number) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + count);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
