"use client";
import { useMemo, useState } from "react";
import type { PersonalTodo, TaskPriority, TodoCategory } from "@/lib/tasks";
import { TASK_CATEGORIES, TASK_PRIORITIES } from "@/lib/tasks";
import {
  archivePersonalTodoAction,
  deletePersonalTodoAction,
  savePersonalTodoAction,
  togglePersonalTodoAction,
} from "@/app/(member)/tasks.actions";

const blank = () => ({
  id: "",
  title: "",
  description: "",
  category: "other" as TodoCategory,
  priority: "medium" as TaskPriority,
  dueDate: "",
});
export default function TodoManager({
  initialTodos,
}: {
  initialTodos: PersonalTodo[];
}) {
  const [todos] = useState(initialTodos);
  const [form, setForm] = useState(blank);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("open");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const shown = useMemo(
    () =>
      todos.filter(
        (todo) =>
          (filter === "all" ||
            (filter === "open"
              ? !todo.completed && !todo.archived
              : filter === "completed"
                ? todo.completed && !todo.archived
                : todo.archived)) &&
          `${todo.title} ${todo.description} ${todo.category}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [todos, filter, search],
  );
  function edit(todo: PersonalTodo) {
    setForm({
      id: todo.id,
      title: todo.title,
      description: todo.description,
      category: todo.category,
      priority: todo.priority,
      dueDate: todo.dueDate,
    });
  }
  async function run(work: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await work();
      setMessage(success);
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Todo update failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    await run(
      () => savePersonalTodoAction({ ...form, id: form.id || undefined }),
      form.id ? "Todo updated." : "Todo created.",
    );
    setForm(blank());
  }
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-2xl border border-line bg-card p-5 sm:p-7">
        <h2 className="text-xl font-semibold text-ink">
          {form.id ? "Edit personal todo" : "Create personal todo"}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">
            Title
            <input
              maxLength={140}
              value={form.title}
              onChange={(event) =>
                setForm({ ...form, title: event.target.value })
              }
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Description
            <textarea
              maxLength={3000}
              rows={3}
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              className="mt-1 block w-full rounded-xl border border-line bg-paper p-3"
            />
          </label>
          <label className="text-sm font-medium">
            Category
            <select
              value={form.category}
              onChange={(event) =>
                setForm({
                  ...form,
                  category: event.target.value as TodoCategory,
                })
              }
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            >
              {TASK_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Priority
            <select
              value={form.priority}
              onChange={(event) =>
                setForm({
                  ...form,
                  priority: event.target.value as TaskPriority,
                })
              }
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            >
              {TASK_PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Deadline
            <input
              type="date"
              value={form.dueDate}
              onChange={(event) =>
                setForm({ ...form, dueDate: event.target.value })
              }
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={busy || !form.title.trim()}
            onClick={() => void save()}
            className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue"
          >
            {busy ? "Saving…" : form.id ? "Save changes" : "Add todo"}
          </button>
          {form.id && (
            <button
              type="button"
              onClick={() => setForm(blank())}
              className="rounded-full border border-line px-4 py-2 text-sm"
            >
              Cancel edit
            </button>
          )}
        </div>
      </section>
      <section className="space-y-4 rounded-2xl border border-line bg-card p-5 sm:p-7">
        <div>
          <h2 className="text-xl font-semibold text-ink">My personal todos</h2>
          <p className="mt-1 text-sm text-mute">
            Private to your account and separate from official team assignments.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Search
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Show
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            >
              <option value="open">Open</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
              <option value="all">All</option>
            </select>
          </label>
        </div>
        <div className="space-y-3">
          {shown.map((todo) => {
            const overdue =
              todo.dueDate &&
              todo.dueDate < today &&
              !todo.completed &&
              !todo.archived;
            return (
              <article
                key={todo.id}
                className="rounded-xl border border-line p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex gap-3">
                    <input
                      aria-label={`Mark ${todo.title} completed`}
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
                      className="mt-1 size-4 accent-gblue"
                    />
                    <div>
                      <h3
                        className={`font-semibold ${todo.completed ? "text-mute line-through" : "text-ink"}`}
                      >
                        {todo.title}
                      </h3>
                      <p className="mt-1 text-xs capitalize text-mute">
                        {todo.category} · {todo.priority}
                        {todo.dueDate ? ` · due ${todo.dueDate}` : ""}
                        {overdue ? " · overdue" : ""}
                      </p>
                      {todo.description && (
                        <p className="mt-2 whitespace-pre-wrap text-sm text-mute">
                          {todo.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={todo.archived}
                      onClick={() => edit(todo)}
                      className="rounded-full border border-line px-3 py-1.5 text-sm"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void run(
                          () =>
                            archivePersonalTodoAction(todo.id, !todo.archived),
                          todo.archived ? "Todo restored." : "Todo archived.",
                        )
                      }
                      className="rounded-full border border-line px-3 py-1.5 text-sm"
                    >
                      {todo.archived ? "Restore" : "Archive"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        window.confirm("Delete this personal todo?") &&
                        void run(
                          () => deletePersonalTodoAction(todo.id),
                          "Todo deleted.",
                        )
                      }
                      className="rounded-full border border-line px-3 py-1.5 text-sm text-gred"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          {shown.length === 0 && (
            <p className="py-8 text-center text-sm text-mute">
              No todos match this view.
            </p>
          )}
        </div>
      </section>
      {message && (
        <p
          role="status"
          className="rounded-xl border border-line bg-card p-4 text-sm"
        >
          {message}
        </p>
      )}
    </div>
  );
}
