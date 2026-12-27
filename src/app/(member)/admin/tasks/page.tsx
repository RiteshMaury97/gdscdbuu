import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import {
  getTaskAssigneeOptions,
  getTaskEventOptions,
  listTeamTasks,
} from "@/lib/tasks.server";
import TaskManager from "./_components/TaskManager";

export const metadata = { title: "Team tasks" };
export const dynamic = "force-dynamic";
export default async function AdminTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const actor = await requireUser();
  if (!isSuperadmin(actor.uid) && actor.role !== "lead") redirect("/forbidden");
  const { cursor } = await searchParams;
  const [result, members, events] = await Promise.all([
    listTeamTasks(actor.uid, actor.role, cursor),
    getTaskAssigneeOptions(actor.uid, actor.role),
    getTaskEventOptions(),
  ]);
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-7">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-gblue">
          Team operations
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Team tasks</h1>
        <p className="mt-2 text-sm text-mute">
          Create assignments and review member submissions. Leads see work in
          their team group.
        </p>
      </header>
      <TaskManager
        tasks={result.tasks as import("@/lib/tasks").TeamTask[]}
        members={members}
        events={events}
      />
      <div className="flex flex-wrap gap-2">
        {cursor && (
          <Link
            href="/admin/tasks"
            className="rounded-full border border-line px-4 py-2 text-sm"
          >
            First page
          </Link>
        )}
        {result.nextCursor && (
          <Link
            href={`/admin/tasks?cursor=${encodeURIComponent(result.nextCursor)}`}
            className="rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
          >
            Next 50 tasks
          </Link>
        )}
      </div>
    </main>
  );
}
