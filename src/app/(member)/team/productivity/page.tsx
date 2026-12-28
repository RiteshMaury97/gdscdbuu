import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { canAccessPersonalProductivity } from "@/lib/role-access";
import {
  getRecentMemberTaskActivity,
  listMemberProductivityTasks,
  listPersonalTodos,
} from "@/lib/tasks.server";
import ProductivityOverview from "./_components/ProductivityOverview";

export const metadata = { title: "My productivity" };
export const dynamic = "force-dynamic";

export default async function MemberProductivityPage() {
  const user = await requireUser();
  if (!canAccessPersonalProductivity(user.role)) redirect("/forbidden");
  const [rows, activityRows, todos] = await Promise.all([
    listMemberProductivityTasks(user.uid),
    getRecentMemberTaskActivity(user.uid),
    listPersonalTodos(user.uid),
  ]);
  const titles = new Map(rows.map(({ task }) => [task.id, task.title]));
  const tasks = rows.map(({ task, assignment }) => ({
    id: task.id,
    title: task.title,
    dueDate: task.dueDate,
    priority: task.priority,
    status: assignment.status,
    updatedAt: assignment.updatedAt || task.updatedAt,
  }));
  const activity = activityRows.map((item) => ({
    ...item,
    title: titles.get(item.taskId) ?? "Task update",
  }));

  return (
    <main className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-7 lg:py-10">
      <header className="overflow-hidden rounded-2xl border border-line bg-card">
        <div aria-hidden="true" className="flex h-1">
          <span className="flex-1 bg-gblue" />
          <span className="flex-1 bg-gred" />
          <span className="flex-1 bg-gyellow" />
          <span className="flex-1 bg-ggreen" />
        </div>
        <div className="flex flex-col gap-5 px-5 py-6 sm:px-8 sm:py-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-gblue">Your work</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Productivity overview
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-mute sm:text-base">
              A clear view of your assignments, deadlines and personal todos.
              This is not a score or member ranking.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/team/tasks"
              className="inline-flex min-h-11 items-center rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
            >
              All tasks
            </Link>
            <Link
              href="/team/todo"
              className="inline-flex min-h-11 items-center rounded-full bg-gblue px-4 py-2.5 text-sm font-semibold text-on-blue hover:opacity-90"
            >
              Personal todo list
            </Link>
          </div>
        </div>
      </header>
      <ProductivityOverview
        tasks={tasks}
        activity={activity}
        todos={todos.filter((todo) => !todo.archived)}
      />
    </main>
  );
}
