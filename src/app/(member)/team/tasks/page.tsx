import Link from "next/link";
import { requireUser } from "@/lib/auth/server";
import { listTeamTasks } from "@/lib/tasks.server";

export const metadata = { title: "My team tasks" };
export const dynamic = "force-dynamic";

export default async function TeamTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const user = await requireUser();
  const { cursor } = await searchParams;
  const result = await listTeamTasks(user.uid, user.role, cursor);
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-7">
      <header>
        <p className="text-sm font-medium text-gblue">Team work</p>
        <h1 className="mt-1 text-3xl font-semibold text-ink">
          My assigned tasks
        </h1>
        <p className="mt-2 text-sm text-mute">
          Official assignments are separate from your personal todo list.
        </p>
      </header>
      <div className="space-y-3">
        {result.tasks.map((row) => {
          const task = "task" in row ? row.task : row;
          const assignment = "assignment" in row ? row.assignment : null;
          return (
            <article
              key={task.id}
              className="rounded-2xl border border-line bg-card p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-ink">{task.title}</h2>
                  <p className="mt-1 text-sm text-mute">
                    {task.category} ·{" "}
                    <span className="capitalize">
                      {assignment?.status ?? task.status}
                    </span>{" "}
                    · {task.priority}
                    {task.dueDate ? ` · due ${task.dueDate}` : ""}
                  </p>
                  {task.description && (
                    <p className="mt-3 max-w-2xl text-sm leading-6 text-mute">
                      {task.description}
                    </p>
                  )}
                </div>
                <Link
                  href={`/team/tasks/${task.id}`}
                  className="rounded-full border border-line px-4 py-2 text-sm font-semibold"
                >
                  View task
                </Link>
              </div>
              {assignment && (
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-wash">
                  <div
                    className="h-full rounded-full bg-gblue"
                    style={{ width: `${assignment.progress}%` }}
                  />
                </div>
              )}
            </article>
          );
        })}
        {result.tasks.length === 0 && (
          <div className="rounded-2xl border border-line bg-card p-8 text-center">
            <h2 className="font-semibold text-ink">No assigned tasks</h2>
            <p className="mt-2 text-sm text-mute">
              New assignments will appear here.
            </p>
          </div>
        )}
      </div>
      {result.nextCursor && (
        <Link
          href={`/team/tasks?cursor=${encodeURIComponent(result.nextCursor)}`}
          className="inline-block rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
        >
          Next tasks
        </Link>
      )}
      <div className="flex flex-wrap gap-3">
        <Link
          href="/team/todo"
          className="rounded-full border border-line px-4 py-2 text-sm"
        >
          Personal todos
        </Link>
        <Link
          href="/team/productivity"
          className="rounded-full border border-line px-4 py-2 text-sm"
        >
          Productivity overview
        </Link>
      </div>
    </main>
  );
}
