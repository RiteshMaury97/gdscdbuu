"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import {
  acceptTask,
  addTaskComment,
  archivePersonalTodo,
  cancelTask,
  createTeamTask,
  deletePersonalTodo,
  reassignTask,
  reviewTaskSubmission,
  savePersonalTodo,
  submitTask,
  togglePersonalTodo,
  updateTeamTask,
  updateTaskProgress,
} from "@/lib/tasks.server";
import type { TaskPriority } from "@/lib/tasks";
import {
  canAccessPersonalTodos,
  canAccessTaskWorkspace,
} from "@/lib/role-access";

async function manager() {
  const actor = await requireUser();
  if (!isSuperadmin(actor.uid) && actor.role !== "lead")
    throw new Error(
      "Only a team lead or configured superadmin can manage team tasks.",
    );
  return actor;
}
function refreshTask(taskId?: string) {
  revalidatePath("/admin/tasks");
  revalidatePath("/admin/productivity");
  revalidatePath("/team/tasks");
  revalidatePath("/team/productivity");
  if (taskId) revalidatePath(`/team/tasks/${taskId}`);
}
export async function createTeamTaskAction(input: {
  title: string;
  description: string;
  instructions: string;
  category: string;
  priority: string;
  assignedUids: string[];
  startDate: string;
  dueDate: string;
  estimatedEffortHours: number;
  project: string;
  eventId: string;
  draft?: boolean;
}) {
  const actor = await manager();
  const result = await createTeamTask({
    ...input,
    actorUid: actor.uid,
    actorRole: actor.role,
  });
  refreshTask(result.id);
  return result;
}
export async function reassignTaskAction(
  taskId: string,
  assignedUids: string[],
) {
  const actor = await manager();
  await reassignTask({
    actorUid: actor.uid,
    actorRole: actor.role,
    taskId,
    assignedUids,
  });
  refreshTask(taskId);
  return { success: true };
}
export async function updateTeamTaskAction(input: {
  taskId: string;
  title: string;
  description: string;
  instructions: string;
  category: string;
  priority: TaskPriority;
  startDate: string;
  dueDate: string;
  estimatedEffortHours: number;
  project: string;
}) {
  const actor = await manager();
  await updateTeamTask({
    ...input,
    actorUid: actor.uid,
    actorRole: actor.role,
  });
  refreshTask(input.taskId);
  return { success: true };
}
export async function cancelTaskAction(taskId: string) {
  const actor = await manager();
  await cancelTask({ actorUid: actor.uid, actorRole: actor.role, taskId });
  refreshTask(taskId);
  return { success: true };
}
export async function acceptTaskAction(taskId: string) {
  const actor = await requireUser();
  if (!canAccessTaskWorkspace(actor.role))
    throw new Error("Team task access required.");
  await acceptTask(actor.uid, taskId);
  refreshTask(taskId);
  return { success: true };
}
export async function updateTaskProgressAction(
  taskId: string,
  input: { progress: number; actualEffortHours?: number },
) {
  const actor = await requireUser();
  if (!canAccessTaskWorkspace(actor.role))
    throw new Error("Team task access required.");
  await updateTaskProgress(actor.uid, taskId, {
    status: "in-progress",
    ...input,
  });
  refreshTask(taskId);
  return { success: true };
}
export async function submitTaskAction(taskId: string, note: string) {
  const actor = await requireUser();
  if (!canAccessTaskWorkspace(actor.role))
    throw new Error("Team task access required.");
  const result = await submitTask(actor.uid, taskId, note);
  refreshTask(taskId);
  return result;
}
export async function reviewTaskSubmissionAction(input: {
  taskId: string;
  assignmentId: string;
  decision: "approve" | "revision";
  feedback: string;
}) {
  const actor = await manager();
  await reviewTaskSubmission({
    ...input,
    actorUid: actor.uid,
    actorRole: actor.role,
  });
  refreshTask(input.taskId);
  return { success: true };
}
export async function addTaskCommentAction(input: {
  taskId: string;
  kind: "comment" | "clarification";
  body: string;
}) {
  const actor = await requireUser();
  if (!canAccessTaskWorkspace(actor.role))
    throw new Error("Team task access required.");
  const result = await addTaskComment({
    ...input,
    actorUid: actor.uid,
    actorRole: actor.role,
    actorName: actor.name,
  });
  refreshTask(input.taskId);
  return result;
}
export async function savePersonalTodoAction(input: {
  id?: string;
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  dueDate: string;
}) {
  const actor = await requireUser();
  if (!canAccessPersonalTodos(actor.role))
    throw new Error("Personal todo access required.");
  const result = await savePersonalTodo({ ...input, uid: actor.uid });
  revalidatePath("/team/todo");
  revalidatePath("/team/productivity");
  return result;
}
export async function togglePersonalTodoAction(id: string, completed: boolean) {
  const actor = await requireUser();
  if (!canAccessPersonalTodos(actor.role))
    throw new Error("Personal todo access required.");
  await togglePersonalTodo(actor.uid, id, completed);
  revalidatePath("/team/todo");
  revalidatePath("/team/productivity");
  return { success: true };
}
export async function archivePersonalTodoAction(id: string, archived: boolean) {
  const actor = await requireUser();
  if (!canAccessPersonalTodos(actor.role))
    throw new Error("Personal todo access required.");
  await archivePersonalTodo(actor.uid, id, archived);
  revalidatePath("/team/todo");
  return { success: true };
}
export async function deletePersonalTodoAction(id: string) {
  const actor = await requireUser();
  if (!canAccessPersonalTodos(actor.role))
    throw new Error("Personal todo access required.");
  await deletePersonalTodo(actor.uid, id);
  revalidatePath("/team/todo");
  return { success: true };
}
