import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { canAccessTeamTasks } from "@/lib/role-access";
import { listTeamTasks } from "@/lib/tasks.server";
import AssignedTaskList from "./_components/AssignedTaskList";

export const metadata = { title: "My assigned tasks" };
export const dynamic = "force-dynamic";

export default async function TeamTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const user = await requireUser();
  if (!canAccessTeamTasks(user.role)) redirect("/forbidden");
  const { cursor } = await searchParams;
  const result = await listTeamTasks(user.uid, user.role, cursor);
  const tasks = result.tasks.map((row) =>
    "task" in row
      ? { task: row.task, assignment: row.assignment }
      : { task: row, assignment: null },
  );

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-7">
      <div
        aria-hidden="true"
        className="grid h-1.5 grid-cols-4 overflow-hidden rounded-full"
      >
        <span className="bg-gblue" />
        <span className="bg-gred" />
        <span className="bg-gyellow" />
        <span className="bg-ggreen" />
      </div>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-gblue">
          Team work
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          My assigned tasks
        </h1>
        <p className="mt-2 text-sm text-mute">
          Official assignments are separate from your personal todo list.
        </p>
      </header>
      <AssignedTaskList tasks={tasks} />
      {result.nextCursor && (
        <Link
          href={`/team/tasks?cursor=${encodeURIComponent(result.nextCursor)}`}
          className="inline-flex rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue hover:opacity-90"
        >
          Next 50 tasks
        </Link>
      )}
      <div className="flex flex-wrap gap-2">
        <Link
          href="/team/todo"
          className="rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
        >
          Personal todos
        </Link>
        <Link
          href="/team/productivity"
          className="rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
        >
          Productivity overview
        </Link>
      </div>
    </main>
  );
}
