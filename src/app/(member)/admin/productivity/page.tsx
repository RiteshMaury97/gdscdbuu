import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { getTeamTaskAnalytics } from "@/lib/tasks.server";
import ProductivityDashboard from "./_components/ProductivityDashboard";

export const metadata = { title: "Team productivity" };
export const dynamic = "force-dynamic";
export default async function AdminProductivityPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const actor = await requireUser();
  if (!isSuperadmin(actor.uid) && actor.role !== "lead") redirect("/forbidden");
  const { cursor } = await searchParams;
  const data = await getTeamTaskAnalytics(actor.uid, actor.role, cursor);
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-7">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-gblue">
          Team overview
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Productivity</h1>
        <p className="mt-2 text-sm text-mute">
          Assignment and status counts for the current page of up to 50 tasks.
          No task-count member ranking is shown.
        </p>
      </header>
      <section className="space-y-3 rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold">Upcoming deadlines</h2>
        {data.upcoming.map((task) => (
          <div
            key={task.id}
            className="flex flex-wrap justify-between gap-3 border-t border-line pt-3"
          >
            <span>{task.title}</span>
            <span className="text-sm text-mute">
              {task.dueDate} · {task.priority}
            </span>
          </div>
        ))}
        {data.upcoming.length === 0 && (
          <p className="text-sm text-mute">
            No upcoming task deadlines on this page.
          </p>
        )}
      </section>
      <ProductivityDashboard totals={data.totals} rows={data.rows} />
      <div className="flex gap-2">
        {cursor && (
          <Link
            href="/admin/productivity"
            className="rounded-full border border-line px-4 py-2 text-sm"
          >
            First page
          </Link>
        )}
        {data.nextCursor && (
          <Link
            href={`/admin/productivity?cursor=${encodeURIComponent(data.nextCursor)}`}
            className="rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
          >
            Next 50 tasks
          </Link>
        )}
      </div>
    </main>
  );
}
