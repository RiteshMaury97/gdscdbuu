import Link from "next/link";
import {
  ArrowRight,
  CheckSquare,
  ClipboardList,
  UsersRound,
} from "lucide-react";
import type { DashboardRoleData } from "@/lib/dashboard.server";

const actionSets: Record<string, Array<{ label: string; href: string }>> = {
  core: [
    { label: "Open my tasks", href: "/team/tasks" },
    { label: "Manage my todos", href: "/team/todo" },
    { label: "View productivity", href: "/team/productivity" },
  ],
  lead: [
    { label: "Manage team tasks", href: "/admin/tasks" },
    { label: "View team productivity", href: "/admin/productivity" },
    { label: "Review members", href: "/admin/members" },
  ],
  admin: [
    { label: "Review members", href: "/admin/members" },
    { label: "Manage events", href: "/admin/events" },
    { label: "Open my todos", href: "/team/todo" },
  ],
  superadmin: [
    { label: "Open invitations", href: "/admin/invitations" },
    { label: "Manage team tasks", href: "/admin/tasks" },
    { label: "Open sign-in controls", href: "/admin/sso" },
  ],
};

function Metric({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-xl bg-wash p-3">
      <dt className="text-xs text-mute">{label}</dt>
      <dd className="mt-1 text-xl font-semibold text-ink">{value ?? "—"}</dd>
    </div>
  );
}

export default function RolePanels({
  role,
  data,
}: {
  role: string;
  data: DashboardRoleData;
}) {
  if (role === "member") return null;

  return (
    <section
      aria-label={`${role} dashboard panels`}
      className="grid gap-4 xl:grid-cols-2"
    >
      <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <ClipboardList aria-hidden="true" className="size-5 text-gblue" />
          <h2 className="text-lg font-semibold text-ink">
            Your tasks and todos
          </h2>
        </div>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Assigned tasks</h3>
              {role !== "admin" && (
                <Link
                  href={
                    role === "lead" || role === "superadmin"
                      ? "/admin/tasks"
                      : "/team/tasks"
                  }
                  className="text-xs font-semibold text-gblue hover:underline"
                >
                  All tasks
                </Link>
              )}
            </div>
            {data.ownTasks === null ? (
              <p className="mt-3 text-sm text-mute">
                Task data is temporarily unavailable.
              </p>
            ) : data.ownTasks?.length ? (
              <ul className="mt-2 divide-y divide-line">
                {data.ownTasks.map((task) => (
                  <li key={task.id}>
                    <Link
                      href={`/team/tasks/${encodeURIComponent(task.id)}`}
                      className="block py-2.5 hover:text-gblue"
                    >
                      <span className="block text-sm font-medium text-ink">
                        {task.title}
                      </span>
                      <span className="mt-0.5 block text-xs capitalize text-mute">
                        {task.status.replaceAll("-", " ")} ·{" "}
                        {task.dueDate || "No due date"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-mute">No assigned tasks.</p>
            )}
          </div>
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Personal todos</h3>
              <Link
                href="/team/todo"
                className="text-xs font-semibold text-gblue hover:underline"
              >
                Open list
              </Link>
            </div>
            {data.todos === null ? (
              <p className="mt-3 text-sm text-mute">
                Todo data is temporarily unavailable.
              </p>
            ) : data.todos?.length ? (
              <ul className="mt-2 divide-y divide-line">
                {data.todos.map((todo) => (
                  <li key={todo.id} className="flex items-center gap-2 py-2.5">
                    <CheckSquare
                      aria-hidden="true"
                      className={`size-4 shrink-0 ${todo.completed ? "dashboard-todo-bounce text-ggreen" : "text-mute"}`}
                    />
                    <span
                      className={`min-w-0 flex-1 truncate text-sm ${todo.completed ? "text-mute line-through" : "text-ink"}`}
                    >
                      {todo.title}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-mute">No personal todos yet.</p>
            )}
          </div>
        </div>
      </section>

      {(data.chapter ||
        data.teamSummary ||
        data.openInvitations !== undefined) && (
        <section className="rounded-2xl border border-line bg-card p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <UsersRound aria-hidden="true" className="size-5 text-ggreen" />
            <h2 className="text-lg font-semibold text-ink">
              {role === "lead"
                ? "Your team overview"
                : role === "superadmin"
                  ? "Chapter overview"
                  : "Chapter overview"}
            </h2>
          </div>
          {data.chapter && (
            <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Metric label="Members" value={data.chapter.members} />
              <Metric label="Published events" value={data.chapter.events} />
              <Metric
                label="Valid certificates"
                value={data.chapter.certificates}
              />
              {data.chapter.pendingOffers !== undefined && (
                <Metric
                  label="Pending offers"
                  value={data.chapter.pendingOffers}
                />
              )}
            </dl>
          )}
          {data.teamSummary && (
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Metric label="Team tasks" value={data.teamSummary.totalTasks} />
              <Metric
                label="Assignments"
                value={data.teamSummary.totalAssignments}
              />
              <Metric label="In progress" value={data.teamSummary.inProgress} />
              <Metric
                label="Under review"
                value={data.teamSummary.underReview}
              />
              <Metric label="Completed" value={data.teamSummary.completed} />
              <Metric label="Overdue" value={data.teamSummary.overdue} />
            </dl>
          )}
          {data.openInvitations !== undefined && (
            <div className="mt-4 rounded-xl bg-gblue/5 p-4">
              <p className="text-sm font-medium text-ink">Open invitations</p>
              <p className="mt-1 text-2xl font-semibold text-gblue">
                {data.openInvitations ?? "—"}
              </p>
              <p className="text-xs text-mute">Pending chapter invitations</p>
            </div>
          )}
          {data.staffChanges?.length ? (
            <div className="mt-4">
              <h3 className="text-sm font-semibold text-ink">
                Recent staff changes
              </h3>
              <ul className="mt-2 divide-y divide-line">
                {data.staffChanges.map((change, index) => (
                  <li
                    key={`${change.label}-${change.date}-${index}`}
                    className="flex justify-between gap-3 py-2 text-sm"
                  >
                    <span className="capitalize text-ink">{change.label}</span>
                    <span className="shrink-0 text-xs text-mute">
                      {change.date}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            data.staffChanges && (
              <p className="mt-4 text-sm text-mute">No recent staff changes.</p>
            )
          )}
        </section>
      )}

      <section className="rounded-2xl border border-line bg-card p-5 sm:p-6 xl:col-span-2">
        <h2 className="text-lg font-semibold text-ink">Quick actions</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {(actionSets[role] ?? actionSets.core).map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:border-gblue hover:text-gblue"
            >
              {action.label}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          ))}
        </div>
      </section>
    </section>
  );
}
