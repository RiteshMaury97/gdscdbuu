"use client";

import { useMemo, useState, type FormEvent } from "react";
import type { PersonalTodo, TaskPriority, TodoCategory } from "@/lib/tasks";
import { TASK_CATEGORIES, TASK_PRIORITIES } from "@/lib/tasks";
import {
  archivePersonalTodoAction,
  deletePersonalTodoAction,
  savePersonalTodoAction,
  togglePersonalTodoAction,
} from "@/app/(member)/tasks.actions";

type TodoFilter = "open" | "completed" | "all" | "archived";

const FILTERS: { value: TodoFilter; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "completed", label: "Completed" },
  { value: "all", label: "All" },
  { value: "archived", label: "Archived" },
];

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: "bg-ggreen/10 text-ggreen",
  medium: "bg-gyellow/20 text-ink",
  high: "bg-gred/10 text-gred",
  urgent: "bg-gred/10 text-gred",
};

const blank = () => ({
  id: "",
  title: "",
  description: "",
  category: "other" as TodoCategory,
  priority: "medium" as TaskPriority,
  dueDate: "",
});

function getToday() {
  const value = new Date();
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function formatDueDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function TodoManager({
  initialTodos,
}: {
  initialTodos: PersonalTodo[];
}) {
  const [todos] = useState(initialTodos);
  const [form, setForm] = useState(blank);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<TodoFilter>("open");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const activeTodos = todos.filter((todo) => !todo.archived);
  const completedCount = activeTodos.filter((todo) => todo.completed).length;
  const progress = activeTodos.length
    ? Math.round((completedCount / activeTodos.length) * 100)
    : 0;
  const shown = useMemo(
    () =>
      todos.filter((todo) => {
        const matchesFilter =
          filter === "all" ||
          (filter === "open" && !todo.completed && !todo.archived) ||
          (filter === "completed" && todo.completed && !todo.archived) ||
          (filter === "archived" && todo.archived);
        const matchesSearch = `${todo.title} ${todo.description} ${todo.category} ${todo.priority}`
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        return matchesFilter && matchesSearch;
      }),
    [todos, filter, search],
  );

  function countFor(value: TodoFilter) {
    return todos.filter((todo) =>
      value === "all"
        ? true
        : value === "open"
          ? !todo.completed && !todo.archived
          : value === "completed"
            ? todo.completed && !todo.archived
            : todo.archived,
    ).length;
  }

  function edit(todo: PersonalTodo) {
    setForm({
      id: todo.id,
      title: todo.title,
      description: todo.description,
      category: todo.category,
      priority: todo.priority,
      dueDate: todo.dueDate,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function run(work: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await work();
      setMessage(success);
      window.location.reload();
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Todo update failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await run(
      () => savePersonalTodoAction({ ...form, id: form.id || undefined }),
      form.id ? "Todo updated." : "Todo created.",
    );
    if (saved) setForm(blank());
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={(event) => void save(event)}
        className="space-y-5 rounded-2xl border border-line bg-card p-4 sm:p-6"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.14em] text-gblue">
            Personal workspace
          </p>
          <h2 className="mt-1 text-xl font-bold text-ink">
            {form.id ? "Edit todo" : "Add a todo"}
          </h2>
          <p className="mt-1 text-sm text-mute">
            Keep your personal reminders separate from official team assignments.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-ink sm:col-span-2">
            Title
            <input
              required
              maxLength={140}
              value={form.title}
              onChange={(event) =>
                setForm({ ...form, title: event.target.value })
              }
              className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-ink"
            />
          </label>
          <label className="text-sm font-medium text-ink sm:col-span-2">
            Description
            <textarea
              maxLength={3000}
              rows={3}
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              className="mt-1.5 block w-full rounded-xl border border-line bg-paper p-3 text-ink"
            />
          </label>
          <label className="text-sm font-medium text-ink">
            Category
            <select
              value={form.category}
              onChange={(event) =>
                setForm({ ...form, category: event.target.value as TodoCategory })
              }
              className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-ink"
            >
              {TASK_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-ink">
            Priority
            <select
              value={form.priority}
              onChange={(event) =>
                setForm({ ...form, priority: event.target.value as TaskPriority })
              }
              className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-ink"
            >
              {TASK_PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-ink">
            Deadline
            <input
              type="date"
              value={form.dueDate}
              onChange={(event) =>
                setForm({ ...form, dueDate: event.target.value })
              }
              className="mt-1.5 h-11 w-full rounded-xl border border-line bg-paper px-3 text-ink"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy || !form.title.trim()}
            className="min-h-11 rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-50"
          >
            {busy ? "Saving..." : form.id ? "Save changes" : "Add todo"}
          </button>
          {form.id && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setForm(blank())}
              className="min-h-11 rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
            >
              Cancel edit
            </button>
          )}
        </div>
      </form>

      <section className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-ink">My personal todos</h2>
            <p className="mt-1 text-sm text-mute">
              {completedCount} of {activeTodos.length} completed
            </p>
          </div>
          <span className="rounded-full bg-ggreen/10 px-3 py-1.5 text-sm font-semibold text-ggreen">
            {progress}% complete
          </span>
        </div>
        <div
          className="h-2.5 overflow-hidden rounded-full bg-wash"
          role="progressbar"
          aria-label="Active todos completed"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div
            className="h-full rounded-full bg-ggreen transition-[width]"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-48 flex-1 text-sm font-medium text-ink">
            Search todos
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Title, description, category"
              className="mt-1.5 h-11 w-full rounded-full border border-line bg-paper px-4 text-ink placeholder:text-mute"
            />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter todos">
            {FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
                className={`min-h-11 rounded-full border px-3.5 py-2 text-sm font-semibold ${filter === item.value ? "border-gblue bg-gblue/10 text-gblue" : "border-line text-ink hover:bg-wash"}`}
              >
                {item.label} ({countFor(item.value)})
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3" aria-live="polite">
          {shown.map((todo) => {
            const overdue =
              Boolean(todo.dueDate) &&
              todo.dueDate < getToday() &&
              !todo.completed &&
              !todo.archived;
            return (
              <article
                key={todo.id}
                className={`rounded-2xl border p-4 sm:p-5 ${todo.completed ? "border-line bg-wash/40" : "border-line bg-card"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <input
                      aria-label={`${todo.completed ? "Reopen" : "Mark"} ${todo.title} ${todo.completed ? "todo" : "completed"}`}
                      type="checkbox"
                      checked={todo.completed}
                      disabled={todo.archived || busy}
                      onChange={() =>
                        void run(
                          () =>
                            togglePersonalTodoAction(todo.id, !todo.completed),
                          todo.completed ? "Todo reopened." : "Todo completed.",
                        )
                      }
                      className="mt-1 size-4 shrink-0 accent-gblue"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`break-words font-semibold ${todo.completed ? "text-mute line-through" : "text-ink"}`}
                        >
                          {todo.title}
                        </h3>
                        {overdue && (
                          <span className="rounded-full bg-gred/10 px-2.5 py-1 text-xs font-semibold text-gred">
                            Overdue
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${PRIORITY_STYLES[todo.priority]}`}
                        >
                          {todo.priority} priority
                        </span>
                        <span className="rounded-full bg-wash px-2.5 py-1 text-xs font-medium capitalize text-mute">
                          {todo.category}
                        </span>
                        {todo.dueDate && (
                          <span className="rounded-full bg-wash px-2.5 py-1 text-xs text-mute">
                            Due {formatDueDate(todo.dueDate)}
                          </span>
                        )}
                      </div>
                      {todo.description && (
                        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-mute">
                          {todo.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pl-7 sm:pl-0">
                    <button
                      type="button"
                      disabled={busy || todo.archived}
                      onClick={() => edit(todo)}
                      className="min-h-10 rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-ink hover:bg-wash disabled:opacity-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () =>
                            archivePersonalTodoAction(todo.id, !todo.archived),
                          todo.archived ? "Todo restored." : "Todo archived.",
                        )
                      }
                      className="min-h-10 rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-ink hover:bg-wash"
                    >
                      {todo.archived ? "Restore" : "Archive"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        window.confirm("Delete this personal todo?") &&
                        void run(
                          () => deletePersonalTodoAction(todo.id),
                          "Todo deleted.",
                        )
                      }
                      className="min-h-10 rounded-full border border-gred/40 px-3.5 py-2 text-sm font-semibold text-gred hover:bg-gred/10"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          {shown.length === 0 && (
            <div className="rounded-2xl border border-dashed border-line p-8 text-center">
              <h3 className="font-semibold text-ink">
                {todos.length === 0 ? "No personal todos yet" : "No todos match this view"}
              </h3>
              <p className="mt-2 text-sm text-mute">
                {todos.length === 0
                  ? "Add a todo above to start your personal list."
                  : "Try another filter or update your search."}
              </p>
            </div>
          )}
        </div>
      </section>
      {message && (
        <p role="status" className="rounded-xl border border-line bg-card p-4 text-sm text-ink">
          {message}
        </p>
      )}
    </div>
  );
}
