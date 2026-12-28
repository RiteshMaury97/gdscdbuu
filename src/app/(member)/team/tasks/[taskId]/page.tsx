import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { canAccessTaskWorkspace } from "@/lib/role-access";
import { getTaskAssigneeOptions, getTaskDetail } from "@/lib/tasks.server";
import TaskWorkspace from "./_components/TaskWorkspace";

export const dynamic = "force-dynamic";
export default async function TeamTaskDetailPage({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  const user = await requireUser();
  if (!canAccessTaskWorkspace(user.role)) notFound();
  const { taskId } = await params;
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(taskId)) notFound();
  let detail;
  try {
    detail = await getTaskDetail(user.uid, user.role, taskId);
  } catch {
    notFound();
  }
  if (!detail) notFound();
  const manager = isSuperadmin(user.uid) || detail.managerScope;
  const members = manager
    ? await getTaskAssigneeOptions(user.uid, user.role)
    : [];
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-7">
      <TaskWorkspace
        detail={detail}
        actorUid={user.uid}
        manager={manager}
        members={members}
      />
    </main>
  );
}
