"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { TaskCategory, TaskPriority, TeamTask } from "@/lib/tasks";
import { TASK_CATEGORIES, TASK_PRIORITIES } from "@/lib/tasks";
import { createTeamTaskAction } from "@/app/(member)/tasks.actions";

export type TaskMemberOption = {
  uid: string;
  name: string;
  email: string;
  group: string;
};
export type TaskEventOption = { id: string; title: string };
const empty = () => ({
  title: "",
  description: "",
  instructions: "",
  category: "other" as TaskCategory,
  priority: "medium" as TaskPriority,
  assignedUids: [] as string[],
  startDate: "",
  dueDate: "",
  estimatedEffortHours: 0,
  project: "",
  eventId: "",
  draft: false,
});
export default function TaskManager({
  tasks,
  members,
  events,
}: {
  tasks: TeamTask[];
  members: TaskMemberOption[];
  events: TaskEventOption[];
}) {
  const [form, setForm] = useState(empty);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const visible = useMemo(
    () =>
      tasks.filter(
        (task) =>
          `${task.title} ${task.description} ${task.project}`
            .toLowerCase()
            .includes(search.toLowerCase()) &&
          (status === "all" || task.status === status),
      ),
    [tasks, search, status],
  );
  async function create() {
    setBusy(true);
    setMessage("");
    try {
      await createTeamTaskAction(form);
      setForm(empty());
      setMessage(
        form.draft
          ? "Draft saved."
          : "Task created and assignees notified where mail is configured.",
      );
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Task could not be created.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-7">
      <section className="space-y-4 rounded-2xl border border-line bg-card p-5 sm:p-7">
        <div>
          <h2 className="text-xl font-semibold text-ink">Create a team task</h2>
          <p className="mt-1 text-sm text-mute">
            Assignments are official team work. Personal todos stay separate.
          </p>
        </div>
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
          <label className="text-sm font-medium">
            Category
            <select
              value={form.category}
              onChange={(event) =>
                setForm({
                  ...form,
                  category: event.target.value as TaskCategory,
                })
              }
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            >
              {TASK_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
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
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            >
              {TASK_PRIORITIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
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
              className="mt-1 block w-full rounded-xl border border-line bg-paper px-3 py-2"
            />
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Detailed instructions
            <textarea
              maxLength={10000}
              rows={5}
              value={form.instructions}
              onChange={(event) =>
                setForm({ ...form, instructions: event.target.value })
              }
              className="mt-1 block w-full rounded-xl border border-line bg-paper px-3 py-2"
            />
          </label>
          <label className="text-sm font-medium">
            Start date
            <input
              type="date"
              value={form.startDate}
              onChange={(event) =>
                setForm({ ...form, startDate: event.target.value })
              }
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Due date
            <input
              type="date"
              value={form.dueDate}
              onChange={(event) =>
                setForm({ ...form, dueDate: event.target.value })
              }
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Estimated hours
            <input
              type="number"
              min="0"
              max="1000"
              step="0.5"
              value={form.estimatedEffortHours}
              onChange={(event) =>
                setForm({
                  ...form,
                  estimatedEffortHours: Number(event.target.value),
                })
              }
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Related project
            <input
              maxLength={120}
              value={form.project}
              onChange={(event) =>
                setForm({ ...form, project: event.target.value })
              }
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            />
          </label>
          <label className="text-sm font-medium">
            Related published event
            <select
              value={form.eventId}
              onChange={(event) =>
                setForm({ ...form, eventId: event.target.value })
              }
              className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
            >
              <option value="">No related event</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Assign members
            <select
              multiple
              value={form.assignedUids}
              onChange={(event) =>
                setForm({
                  ...form,
                  assignedUids: [...event.currentTarget.selectedOptions].map(
                    (option) => option.value,
                  ),
                })
              }
              className="mt-1 block min-h-36 w-full rounded-xl border border-line bg-paper px-3 py-2"
            >
              {members.map((member) => (
                <option key={member.uid} value={member.uid}>
                  {member.name} · {member.group}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-mute">
              Use Ctrl or Command to select multiple members.
            </span>
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.draft}
            onChange={(event) =>
              setForm({ ...form, draft: event.target.checked })
            }
            className="size-4 accent-gblue"
          />
          Save as draft without notifying members
        </label>
        <button
          type="button"
          disabled={
            busy ||
            !form.title.trim() ||
            (!form.draft && !form.assignedUids.length)
          }
          onClick={() => void create()}
          className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-50"
        >
          {busy
            ? "Creating…"
            : form.draft
              ? "Save draft"
              : "Create and assign task"}
        </button>
        {message && (
          <p role="status" className="text-sm text-mute">
            {message}
          </p>
        )}
      </section>
      <section className="space-y-4 rounded-2xl border border-line bg-card p-5 sm:p-7">
        <div>
          <h2 className="text-xl font-semibold text-ink">Team tasks</h2>
          <p className="mt-1 text-sm text-mute">
            Showing the current page of up to 50 tasks.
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
            Status
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
            >
              <option value="all">All statuses</option>
              <option value="draft">Draft</option>
              <option value="assigned">Assigned</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
        </div>
        <div className="space-y-3">
          {visible.map((task) => (
            <article
              key={task.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line p-4"
            >
              <div>
                <p className="font-semibold text-ink">{task.title}</p>
                <p className="mt-1 text-sm text-mute">
                  {task.category} · {task.priority} · {task.assignedUids.length}{" "}
                  assigned{task.dueDate ? ` · due ${task.dueDate}` : ""}
                </p>
              </div>
              <Link
                href={`/team/tasks/${task.id}`}
                className="rounded-full border border-line px-4 py-2 text-sm font-semibold"
              >
                Open task
              </Link>
            </article>
          ))}
          {visible.length === 0 && (
            <p className="py-8 text-center text-sm text-mute">
              No team tasks match this filter.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
