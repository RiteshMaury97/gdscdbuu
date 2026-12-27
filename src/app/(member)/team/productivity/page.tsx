import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import {
  getMemberTaskStats,
  getRecentMemberTaskActivity,
  listTeamTasks,
} from "@/lib/tasks.server";

export const metadata = { title: "My productivity" };
export const dynamic = "force-dynamic";
export default async function MemberProductivityPage() {
  const user = await requireUser();
  const [stats, result, activity] = await Promise.all([
    getMemberTaskStats(user.uid),
    listTeamTasks(user.uid, user.role),
    getRecentMemberTaskActivity(user.uid),
  ]);
  const upcoming = result.tasks
    .map((row) => ("task" in row ? row.task : row))
    .filter((task) => task.dueDate && task.status !== "cancelled")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 6);
  const cards = [
    ["Assigned tasks", stats.total],
    ["Pending", stats.pending],
    ["In progress", stats.inProgress],
    ["Awaiting review", stats.underReview],
    ["Completed", stats.completed],
    ["Overdue", stats.overdue],
    ["Open personal todos", Math.max(0, stats.todoTotal - stats.todoCompleted)],
    ["Completed personal todos", stats.todoCompleted],
  ] as const;
  return (
    <main className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-7">
      <header>
        <p className="text-sm font-medium text-gblue">Your work</p>
        <h1 className="mt-1 text-3xl font-semibold text-ink">
          Productivity overview
        </h1>
        <p className="mt-2 text-sm text-mute">
          A status overview of your assignments and personal todos. It is not a
          productivity score or member ranking.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-line bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Upcoming deadlines</h2>
            <Link href="/team/tasks" className="text-sm text-gblue">
              All tasks
            </Link>
          </div>
          {upcoming.map((task) => (
            <article
              key={task.id}
              className="flex items-center justify-between gap-3 border-t border-line pt-3"
            >
              <div>
                <p className="font-medium">{task.title}</p>
                <p className="text-xs capitalize text-mute">
                  {task.priority} priority · {task.dueDate}
                </p>
              </div>
              <Link
                href={`/team/tasks/${task.id}`}
                className="rounded-full border border-line px-3 py-1.5 text-sm"
              >
                Open
              </Link>
            </article>
          ))}
          {upcoming.length === 0 && (
            <p className="text-sm text-mute">
              No upcoming deadlines on the first task page.
            </p>
          )}
        </section>
        <section className="space-y-3 rounded-2xl border border-line bg-card p-5">
          <h2 className="text-lg font-semibold">Recent task activity</h2>
          {activity.map((item) => (
            <article key={item.id} className="border-t border-line pt-3">
              <p className="text-sm capitalize">
                {item.action.replaceAll("_", " ")}
              </p>
              <p className="text-xs text-mute">
                {item.createdAt
                  ? new Date(item.createdAt).toLocaleString("en-IN", {
                      timeZone: "UTC",
                    })
                  : "Recently"}
              </p>
            </article>
          ))}
          {activity.length === 0 && (
            <p className="text-sm text-mute">No recent task activity.</p>
          )}
        </section>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/team/tasks"
          className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue"
        >
          Open team tasks
        </Link>
        <Link
          href="/team/todo"
          className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold"
        >
          Open personal todos
        </Link>
      </div>
    </main>
  );
}
