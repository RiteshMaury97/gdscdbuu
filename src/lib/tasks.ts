export const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export const TASK_STATUSES = [
  "draft",
  "assigned",
  "accepted",
  "in-progress",
  "under-review",
  "revision-required",
  "completed",
  "cancelled",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const TASK_CATEGORIES = [
  "development",
  "design",
  "documentation",
  "events",
  "learning",
  "communication",
  "other",
] as const;
export type TaskCategory = (typeof TASK_CATEGORIES)[number];
export const TODO_CATEGORIES = TASK_CATEGORIES;
export type TodoCategory = TaskCategory;

export type TeamTask = {
  id: string;
  title: string;
  description: string;
  instructions: string;
  category: TaskCategory;
  assignedUids: string[];
  createdBy: string;
  priority: TaskPriority;
  status: "draft" | "assigned" | "cancelled";
  startDate: string;
  dueDate: string;
  estimatedEffortHours: number;
  project: string;
  eventId: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
};

export type TaskAssignment = {
  id: string;
  taskId: string;
  uid: string;
  status: Exclude<TaskStatus, "draft">;
  progress: number;
  active: boolean;
  actualEffortHours: number | null;
  latestSubmissionId: string;
  createdAt: string;
  updatedAt: string;
  acceptedAt: string;
  completedAt: string;
};

export type TaskSubmission = {
  id: string;
  taskId: string;
  assignmentId: string;
  uid: string;
  note: string;
  revision: number;
  status: "submitted" | "revision-required" | "approved";
  reviewerUid: string;
  feedback: string;
  createdAt: string;
  reviewedAt: string;
};

export type TaskComment = {
  id: string;
  taskId: string;
  assignmentId: string;
  authorUid: string;
  authorName: string;
  body: string;
  kind: "comment" | "clarification" | "system";
  createdAt: string;
};

export type PersonalTodo = {
  id: string;
  uid: string;
  title: string;
  description: string;
  category: TodoCategory;
  priority: TaskPriority;
  dueDate: string;
  completed: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string;
};

const transitions: Record<
  Exclude<TaskStatus, "draft">,
  readonly TaskStatus[]
> = {
  assigned: ["accepted", "cancelled"],
  accepted: ["in-progress", "cancelled"],
  "in-progress": ["under-review", "cancelled"],
  "under-review": ["completed", "revision-required", "cancelled"],
  "revision-required": ["in-progress", "under-review", "cancelled"],
  completed: [],
  cancelled: [],
};

export function isTaskTransitionAllowed(from: TaskStatus, to: TaskStatus) {
  return from !== "draft" && transitions[from].includes(to);
}

export function isTaskPriority(value: unknown): value is TaskPriority {
  return (
    typeof value === "string" && TASK_PRIORITIES.includes(value as TaskPriority)
  );
}

export function isTaskCategory(value: unknown): value is TaskCategory {
  return (
    typeof value === "string" && TASK_CATEGORIES.includes(value as TaskCategory)
  );
}

export function canAccessTask(input: {
  isSuperadmin: boolean;
  isTeamLead: boolean;
  isAssigned: boolean;
  sameLeadScope: boolean;
}) {
  return (
    input.isSuperadmin ||
    input.isAssigned ||
    (input.isTeamLead && input.sameLeadScope)
  );
}

export function canReviewTask(input: {
  isSuperadmin: boolean;
  isTeamLead: boolean;
  isAssigned: boolean;
  sameLeadScope: boolean;
  actorUid: string;
  submitterUid: string;
}) {
  return (
    input.actorUid !== input.submitterUid &&
    (input.isSuperadmin ||
      (input.isTeamLead && !input.isAssigned && input.sameLeadScope))
  );
}

export function isTodoOwner(ownerUid: string, actorUid: string) {
  return Boolean(ownerUid) && ownerUid === actorUid;
}

export function isValidTaskDate(value: string, optional = false) {
  if (!value && optional) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}
