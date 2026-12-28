import "server-only";
import { createHash, randomUUID } from "node:crypto";
import {
  FieldValue,
  Timestamp,
  type Firestore,
} from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { canBeAssignedTeamTasks } from "@/lib/role-access";
import { clientEnv } from "@/lib/env";
import { gdgPaths } from "@/lib/firestore-paths";
import { recordCentralActivity } from "@/lib/identity.server";
import { sendMail } from "@/lib/mail/send";
import { taskNotificationTemplate } from "@/lib/mail/templates";
import {
  canAccessTask,
  canReviewTask,
  isTaskCategory,
  isTaskPriority,
  isTaskTransitionAllowed,
  isTodoOwner,
  isValidTaskDate,
  type PersonalTodo,
  type TaskAssignment,
  type TaskCategory,
  type TaskComment,
  type TaskPriority,
  type TaskStatus,
  type TaskSubmission,
  type TeamTask,
  type TodoCategory,
} from "@/lib/tasks";

const tasksPath = gdgPaths.tasks();
const assignmentsPath = gdgPaths.taskAssignments();
const submissionsPath = gdgPaths.taskSubmissions();
const commentsPath = gdgPaths.taskComments();
const activityPath = gdgPaths.taskActivity();
const todosPath = gdgPaths.personalTodos();
const assignmentIdFor = (taskId: string, uid: string) =>
  createHash("sha256").update(`${taskId}:${uid}`).digest("hex").slice(0, 40);
const iso = (value: unknown) =>
  value instanceof Timestamp
    ? value.toDate().toISOString()
    : value instanceof Date
      ? value.toISOString()
      : typeof value === "string"
        ? value
        : "";
const cleanText = (
  value: unknown,
  max: number,
  label: string,
  required = false,
) => {
  if (typeof value !== "string") throw new Error(`${label} must be text.`);
  const result = value.trim();
  if (result.length > max || (required && !result))
    throw new Error(`Enter a valid ${label.toLowerCase()}.`);
  return result;
};
const taskDoc = (
  id: string,
  data: FirebaseFirestore.DocumentData,
): TeamTask => ({
  id,
  title: String(data.title ?? ""),
  description: String(data.description ?? ""),
  instructions: String(data.instructions ?? ""),
  category: (data.category ?? "other") as TaskCategory,
  assignedUids: Array.isArray(data.assignedUids)
    ? data.assignedUids.filter(
        (item: unknown): item is string => typeof item === "string",
      )
    : [],
  createdBy: String(data.createdBy ?? ""),
  priority: (data.priority ?? "medium") as TaskPriority,
  status:
    data.status === "cancelled"
      ? "cancelled"
      : data.status === "draft"
        ? "draft"
        : "assigned",
  startDate: String(data.startDate ?? ""),
  dueDate: String(data.dueDate ?? ""),
  estimatedEffortHours: Number(data.estimatedEffortHours ?? 0),
  project: String(data.project ?? ""),
  eventId: String(data.eventId ?? ""),
  createdAt: iso(data.createdAt),
  updatedAt: iso(data.updatedAt),
  completedAt: iso(data.completedAt),
});
const assignmentDoc = (
  id: string,
  data: FirebaseFirestore.DocumentData,
): TaskAssignment => ({
  id,
  taskId: String(data.taskId ?? ""),
  uid: String(data.uid ?? ""),
  status: (data.status ?? "assigned") as TaskAssignment["status"],
  progress: Number(data.progress ?? 0),
  active: data.active !== false,
  actualEffortHours:
    typeof data.actualEffortHours === "number" ? data.actualEffortHours : null,
  latestSubmissionId: String(data.latestSubmissionId ?? ""),
  createdAt: iso(data.createdAt),
  updatedAt: iso(data.updatedAt),
  acceptedAt: iso(data.acceptedAt),
  completedAt: iso(data.completedAt),
});
function taskActorScope(
  actorUid: string,
  actorRole: string,
  targetGroup: string,
) {
  if (isSuperadmin(actorUid)) return { canManage: true, sameScope: true };
  return {
    canManage: actorRole === "lead" && Boolean(targetGroup),
    sameScope: Boolean(targetGroup),
  };
}
async function getTeamEntry(db: Firestore, uid: string) {
  const snapshot = await db
    .collection(gdgPaths.collection("teamMembers"))
    .where("uid", "==", uid)
    .limit(2)
    .get();
  return (
    snapshot.docs.find((doc) => doc.data().visible === true) ??
    snapshot.docs[0] ??
    null
  );
}
async function validateAssignees(
  db: Firestore,
  actorUid: string,
  actorRole: string,
  uids: string[],
) {
  const unique = [...new Set(uids.map((uid) => uid.trim()).filter(Boolean))];
  if (!unique.length || unique.length > 100)
    throw new Error("Choose between 1 and 100 members.");
  const actorTeam = await getTeamEntry(db, actorUid);
  const actorGroup = String(actorTeam?.data().group ?? "");
  const canManage = taskActorScope(actorUid, actorRole, actorGroup).canManage;
  if (!canManage)
    throw new Error(
      "Only a team lead or configured superadmin can manage team tasks.",
    );
  const candidates = await Promise.all(
    unique.map(async (uid) => {
      const [profile, access, team] = await Promise.all([
        db.doc(gdgPaths.user(uid)).get(),
        db.doc(gdgPaths.access(uid)).get(),
        getTeamEntry(db, uid),
      ]);
      const status =
        access.data()?.organizations?.gdg?.status ??
        access.data()?.status ??
        profile.data()?.status;
      if (!profile.exists || !team || status === "suspended")
        throw new Error(
          "Each assignee must be an active linked GDG team member.",
        );
      const role = String(
        access.data()?.organizations?.gdg?.role ??
          profile.data()?.role ??
          "member",
      );
      if (!isSuperadmin(uid) && !canBeAssignedTeamTasks(role))
        throw new Error(
          "Team tasks can only be assigned to Core or staff roles.",
        );
      if (
        !isSuperadmin(actorUid) &&
        (actorRole !== "lead" || String(team.data().group ?? "") !== actorGroup)
      )
        throw new Error(
          "Team leads can assign tasks only within their team group.",
        );
      return {
        uid,
        name: String(
          profile.data()?.displayName ?? team.data().name ?? "Member",
        ),
        email: String(profile.data()?.email ?? ""),
      };
    }),
  );
  return candidates;
}
async function leadTaskInScope(
  db: Firestore,
  actorUid: string,
  task: TeamTask,
) {
  const actorTeam = await getTeamEntry(db, actorUid);
  const actorGroup = String(actorTeam?.data().group ?? "");
  if (!actorGroup) return false;
  if (task.status === "draft" && task.createdBy === actorUid) return true;
  if (!task.assignedUids.length) return false;
  const assignees = await Promise.all(
    task.assignedUids.map((uid) => getTeamEntry(db, uid)),
  );
  return (
    assignees.length === task.assignedUids.length &&
    assignees.every(
      (entry) => entry && String(entry.data().group ?? "") === actorGroup,
    )
  );
}
async function listLeadTasksInGroup(
  db: Firestore,
  actorUid: string,
  group: string,
) {
  if (!group) return [];
  const entries = await db
    .collection(gdgPaths.collection("teamMembers"))
    .where("group", "==", group)
    .limit(500)
    .get();
  const groupUids = [
    ...new Set(
      entries.docs.map((doc) => String(doc.data().uid ?? "")).filter(Boolean),
    ),
  ];
  const queries = [
    db.collection(tasksPath).where("createdBy", "==", actorUid).get(),
    ...Array.from(
      { length: Math.ceil(groupUids.length / 30) },
      (_unused, index) =>
        db
          .collection(tasksPath)
          .where(
            "assignedUids",
            "array-contains-any",
            groupUids.slice(index * 30, index * 30 + 30),
          )
          .get(),
    ),
  ];
  const snapshots = await Promise.all(queries);
  const documents = new Map(
    snapshots.flatMap((snapshot) => snapshot.docs).map((doc) => [doc.id, doc]),
  );
  return [...documents.values()]
    .map((doc) => taskDoc(doc.id, doc.data()))
    .filter(
      (task) =>
        (task.status === "draft" && task.createdBy === actorUid) ||
        (task.assignedUids.length > 0 &&
          task.assignedUids.every((uid) => groupUids.includes(uid))),
    )
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}
async function assertTaskAccess(
  db: Firestore,
  actorUid: string,
  actorRole: string,
  task: TeamTask,
  assignment?: TaskAssignment,
) {
  if (isSuperadmin(actorUid)) return true;
  if (actorRole === "lead" && (await leadTaskInScope(db, actorUid, task)))
    return true;
  if (
    canAccessTask({
      isSuperadmin: false,
      isTeamLead: actorRole === "lead",
      isAssigned: assignment?.uid === actorUid,
      sameLeadScope: false,
    })
  )
    return true;
  throw new Error(
    "You cannot access this task or it is outside your team group.",
  );
}
async function writeTaskActivity(
  db: Firestore,
  taskId: string,
  event: {
    actorUid: string;
    targetUid?: string;
    action: string;
    details?: Record<string, string | number | boolean>;
  },
) {
  await db
    .collection(activityPath)
    .add({ taskId, ...event, createdAt: FieldValue.serverTimestamp() });
}
async function audit(input: {
  actorUid: string;
  action: string;
  taskId?: string;
  todoId?: string;
  targetUid?: string;
  success?: boolean;
  correlationId: string;
}) {
  await recordCentralActivity({
    uid: input.actorUid,
    platform: "gdg",
    website: new URL(clientEnv.siteUrl).hostname,
    type: input.action as Parameters<typeof recordCentralActivity>[0]["type"],
    description: input.action.toLowerCase().replaceAll("_", " "),
    targetType: input.taskId ? "team_task" : "personal_todo",
    targetId: input.taskId ?? input.todoId ?? "",
    targetMemberUid: input.targetUid,
    correlationId: input.correlationId,
    success: input.success ?? true,
  }).catch(() => undefined);
}
async function notify(
  uid: string,
  title: string,
  message: string,
  taskId: string,
) {
  try {
    const profile = await getAdminFirestore().doc(gdgPaths.user(uid)).get();
    const email = String(profile.data()?.email ?? "");
    if (!email) return;
    const content = taskNotificationTemplate(
      String(profile.data()?.displayName ?? "Member"),
      title,
      message,
      `${clientEnv.siteUrl.replace(/\/$/, "")}/team/tasks/${encodeURIComponent(taskId)}`,
    );
    await sendMail({
      to: email,
      subject: `GDG task update: ${title}`,
      ...content,
    });
  } catch {
    // Task state is committed before best-effort email delivery.
  }
}

export async function createTeamTask(input: {
  actorUid: string;
  actorRole: string;
  title: string;
  description: string;
  instructions: string;
  category: unknown;
  priority: unknown;
  assignedUids: string[];
  startDate: string;
  dueDate: string;
  estimatedEffortHours: number;
  project: string;
  eventId: string;
  draft?: boolean;
}) {
  const title = cleanText(input.title, 140, "Task title", true);
  const description = cleanText(input.description, 3000, "Description");
  const instructions = cleanText(input.instructions, 10000, "Instructions");
  if (!isTaskCategory(input.category) || !isTaskPriority(input.priority))
    throw new Error("Choose a valid task category and priority.");
  if (
    !isValidTaskDate(input.startDate, true) ||
    !isValidTaskDate(input.dueDate, true) ||
    (input.startDate && input.dueDate && input.dueDate < input.startDate)
  )
    throw new Error("Enter valid task dates.");
  if (
    !Number.isFinite(input.estimatedEffortHours) ||
    input.estimatedEffortHours < 0 ||
    input.estimatedEffortHours > 1000
  )
    throw new Error("Estimated effort must be between 0 and 1,000 hours.");
  const db = getAdminFirestore();
  const assignees = input.draft
    ? []
    : await validateAssignees(
        db,
        input.actorUid,
        input.actorRole,
        input.assignedUids,
      );
  if (input.eventId) {
    const event = await db.doc(gdgPaths.event(input.eventId)).get();
    if (!event.exists || event.data()?.status !== "published")
      throw new Error("Choose a published event for this task.");
  }
  const ref = db.collection(tasksPath).doc();
  const batch = db.batch();
  batch.create(ref, {
    title,
    description,
    instructions,
    category: input.category,
    assignedUids: assignees.map((person) => person.uid),
    createdBy: input.actorUid,
    priority: input.priority,
    status: input.draft ? "draft" : "assigned",
    startDate: input.startDate,
    dueDate: input.dueDate,
    estimatedEffortHours: input.estimatedEffortHours,
    project: cleanText(input.project, 120, "Project"),
    eventId: input.eventId,
    platform: "gdg",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    completedAt: null,
  });
  for (const person of assignees) {
    const assignmentRef = db
      .collection(assignmentsPath)
      .doc(assignmentIdFor(ref.id, person.uid));
    batch.create(assignmentRef, {
      taskId: ref.id,
      uid: person.uid,
      status: "assigned",
      progress: 0,
      active: true,
      actualEffortHours: null,
      latestSubmissionId: "",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      acceptedAt: null,
      completedAt: null,
    });
  }
  await batch.commit();
  const correlationId = randomUUID();
  await writeTaskActivity(db, ref.id, {
    actorUid: input.actorUid,
    action: "TASK_CREATED",
    details: { assignedCount: assignees.length },
  });
  await audit({
    actorUid: input.actorUid,
    action: "TASK_CREATED",
    taskId: ref.id,
    correlationId,
  });
  await Promise.all(
    assignees.map((person) =>
      recordTaskEvent(input.actorUid, ref.id, "TASK_ASSIGNED", person.uid),
    ),
  );
  await Promise.all(
    assignees.map((person) =>
      notify(
        person.uid,
        title,
        "You have been assigned a new team task.",
        ref.id,
      ),
    ),
  );
  return { id: ref.id };
}

export async function listTeamTasks(
  actorUid: string,
  actorRole: string,
  cursor = "",
) {
  const db = getAdminFirestore();
  if (isSuperadmin(actorUid)) {
    let query = db.collection(tasksPath).orderBy("createdAt", "desc");
    if (cursor) {
      const snap = await db.collection(tasksPath).doc(cursor).get();
      if (snap.exists) query = query.startAfter(snap);
    }
    const page = await query.limit(51).get();
    return {
      tasks: page.docs.slice(0, 50).map((doc) => taskDoc(doc.id, doc.data())),
      nextCursor: page.docs.length > 50 ? (page.docs[49]?.id ?? "") : "",
    };
  }
  if (actorRole === "lead") {
    const actorTeam = await getTeamEntry(db, actorUid);
    const group = String(actorTeam?.data().group ?? "");
    const scoped = await listLeadTasksInGroup(db, actorUid, group);
    const cursorIndex = cursor
      ? scoped.findIndex((task) => task.id === cursor)
      : -1;
    const start = cursorIndex >= 0 ? cursorIndex + 1 : 0;
    const tasks = scoped.slice(start, start + 50);
    return {
      tasks,
      nextCursor: scoped.length > start + 50 ? (tasks.at(-1)?.id ?? "") : "",
    };
  }
  let query = db
    .collection(assignmentsPath)
    .where("uid", "==", actorUid)
    .orderBy("updatedAt", "desc");
  if (cursor) {
    const snap = await db.collection(assignmentsPath).doc(cursor).get();
    if (snap.exists) query = query.startAfter(snap);
  }
  const page = await query.limit(51).get();
  const assignments = page.docs
    .slice(0, 50)
    .map((doc) => assignmentDoc(doc.id, doc.data()));
  const tasks = await Promise.all(
    assignments.map(async (assignment) => {
      const snap = await db.collection(tasksPath).doc(assignment.taskId).get();
      return snap.exists
        ? { task: taskDoc(snap.id, snap.data() ?? {}), assignment }
        : null;
    }),
  );
  return {
    tasks: tasks.filter(
      (value): value is NonNullable<typeof value> => value !== null,
    ),
    nextCursor: page.docs.length > 50 ? (page.docs[49]?.id ?? "") : "",
  };
}

export async function getTaskAssigneeOptions(
  actorUid: string,
  actorRole: string,
) {
  const db = getAdminFirestore();
  const entries = await db
    .collection(gdgPaths.collection("teamMembers"))
    .limit(500)
    .get();
  const actorEntry = await getTeamEntry(db, actorUid);
  const actorGroup = String(actorEntry?.data().group ?? "");
  if (!isSuperadmin(actorUid) && (actorRole !== "lead" || !actorGroup))
    return [];
  const linked = entries.docs.filter(
    (doc) =>
      String(doc.data().uid ?? "") &&
      (isSuperadmin(actorUid) || String(doc.data().group ?? "") === actorGroup),
  );
  const results = await Promise.all(
    linked.map(async (doc) => {
      const uid = String(doc.data().uid);
      const [profile, access] = await Promise.all([
        db.doc(gdgPaths.user(uid)).get(),
        db.doc(gdgPaths.access(uid)).get(),
      ]);
      const status =
        access.data()?.organizations?.gdg?.status ??
        access.data()?.status ??
        profile.data()?.status;
      const role = String(
        access.data()?.organizations?.gdg?.role ??
          profile.data()?.role ??
          "member",
      );
      if (
        !profile.exists ||
        status === "suspended" ||
        (!isSuperadmin(uid) && !canBeAssignedTeamTasks(role))
      )
        return null;
      return {
        uid,
        name: String(
          profile.data()?.displayName ?? doc.data().name ?? "Member",
        ),
        email: String(profile.data()?.email ?? ""),
        group: String(doc.data().group ?? ""),
      };
    }),
  );
  return results
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getTaskEventOptions() {
  const snapshot = await getAdminFirestore()
    .collection(gdgPaths.events())
    .orderBy("createdAt", "desc")
    .limit(100)
    .get();
  return snapshot.docs
    .filter((doc) => doc.data().status === "published")
    .map((doc) => ({
      id: doc.id,
      title: String(doc.data().title ?? "Untitled event"),
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export async function listTaskNotifications(uid: string) {
  const snapshot = await getAdminFirestore()
    .collection(activityPath)
    .where("targetUid", "==", uid)
    .limit(100)
    .get();
  return snapshot.docs
    .map((doc) => {
      const data = doc.data();
      const action = String(data.action ?? "TASK_UPDATED");
      const labels: Record<string, string> = {
        TASK_ASSIGNED: "You were assigned a task",
        TASK_REASSIGNED: "A task assignment changed",
        TASK_PRIORITY_CHANGED: "A task priority changed",
        TASK_DEADLINE_CHANGED: "A task deadline changed",
        TASK_APPROVED: "Your task submission was approved",
        TASK_REVISION_REQUESTED: "Revisions were requested on your task",
        TASK_CANCELLED: "A task assigned to you was cancelled",
      };
      const createdAt = iso(data.createdAt);
      return {
        id: doc.id,
        title: labels[action] ?? "Team task update",
        time: createdAt
          ? new Date(createdAt).toLocaleString("en-IN", { timeZone: "UTC" })
          : "Recently",
        href: `/team/tasks/${encodeURIComponent(String(data.taskId ?? ""))}`,
        createdAt,
      };
    })
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, 12)
    .map((notification) => ({
      id: notification.id,
      title: notification.title,
      time: notification.time,
      href: notification.href,
    }));
}

export async function getTaskDetail(
  actorUid: string,
  actorRole: string,
  taskId: string,
) {
  const db = getAdminFirestore();
  const snapshot = await db.collection(tasksPath).doc(taskId).get();
  if (!snapshot.exists) return null;
  const task = taskDoc(snapshot.id, snapshot.data() ?? {});
  const assignmentId = assignmentIdFor(taskId, actorUid);
  const ownAssignmentSnap = await db
    .collection(assignmentsPath)
    .doc(assignmentId)
    .get();
  const ownAssignment = ownAssignmentSnap.exists
    ? assignmentDoc(ownAssignmentSnap.id, ownAssignmentSnap.data() ?? {})
    : undefined;
  await assertTaskAccess(db, actorUid, actorRole, task, ownAssignment);
  const managerScope =
    isSuperadmin(actorUid) ||
    (actorRole === "lead" && (await leadTaskInScope(db, actorUid, task)));
  const [assignments, comments] = await Promise.all([
    managerScope
      ? db
          .collection(assignmentsPath)
          .where("taskId", "==", taskId)
          .limit(101)
          .get()
      : Promise.resolve(null),
    db
      .collection(commentsPath)
      .where("taskId", "==", taskId)
      .orderBy("createdAt", "asc")
      .limit(200)
      .get(),
  ]);
  const assignmentRows = assignments
    ? assignments.docs.map((doc) => assignmentDoc(doc.id, doc.data()))
    : ownAssignment
      ? [ownAssignment]
      : [];
  const submissionPages = await Promise.all(
    assignmentRows.map((assignment) =>
      db
        .collection(submissionsPath)
        .where("assignmentId", "==", assignment.id)
        .orderBy("revision", "asc")
        .limit(50)
        .get(),
    ),
  );
  const submissions = submissionPages.flatMap((page) =>
    page.docs.map(
      (doc): TaskSubmission => ({
        id: doc.id,
        taskId: String(doc.data().taskId ?? ""),
        assignmentId: String(doc.data().assignmentId ?? ""),
        uid: String(doc.data().uid ?? ""),
        note: String(doc.data().note ?? ""),
        revision: Number(doc.data().revision ?? 1),
        status:
          doc.data().status === "approved" ||
          doc.data().status === "revision-required"
            ? doc.data().status
            : "submitted",
        reviewerUid: String(doc.data().reviewerUid ?? ""),
        feedback: String(doc.data().feedback ?? ""),
        createdAt: iso(doc.data().createdAt),
        reviewedAt: iso(doc.data().reviewedAt),
      }),
    ),
  );
  const safeComments = comments.docs
    .filter((doc) => managerScope || doc.data().assignmentId === assignmentId)
    .map(
      (doc) =>
        ({
          ...doc.data(),
          id: doc.id,
          createdAt: iso(doc.data().createdAt),
        }) as TaskComment,
    );
  return {
    task,
    assignment: ownAssignment ?? null,
    assignments: assignmentRows,
    submissions,
    comments: safeComments,
    managerScope,
  };
}

export async function acceptTask(actorUid: string, taskId: string) {
  const db = getAdminFirestore();
  const assignmentRef = db
    .collection(assignmentsPath)
    .doc(assignmentIdFor(taskId, actorUid));
  const changed = await db.runTransaction(async (tx) => {
    const [assignment, task] = await Promise.all([
      tx.get(assignmentRef),
      tx.get(db.collection(tasksPath).doc(taskId)),
    ]);
    if (
      !task.exists ||
      !assignment.exists ||
      assignment.data()?.active !== true
    )
      throw new Error("Assigned task not found.");
    const current = assignment.data()?.status as TaskStatus;
    if (current === "accepted") return false;
    if (!isTaskTransitionAllowed(current, "accepted"))
      throw new Error("This task cannot be accepted in its current state.");
    tx.update(assignmentRef, {
      status: "accepted",
      acceptedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
  if (changed)
    await recordTaskEvent(actorUid, taskId, "TASK_ACCEPTED", actorUid);
}

export async function updateTaskProgress(
  actorUid: string,
  taskId: string,
  input: {
    status: "in-progress";
    progress: number;
    actualEffortHours?: number;
  },
) {
  if (
    !Number.isInteger(input.progress) ||
    input.progress < 0 ||
    input.progress > 99
  )
    throw new Error(
      "Progress must be a whole number from 0 to 99; completion requires review.",
    );
  if (
    input.actualEffortHours !== undefined &&
    (!Number.isFinite(input.actualEffortHours) ||
      input.actualEffortHours < 0 ||
      input.actualEffortHours > 1000)
  )
    throw new Error("Actual effort must be between 0 and 1,000 hours.");
  const db = getAdminFirestore();
  const ref = db
    .collection(assignmentsPath)
    .doc(assignmentIdFor(taskId, actorUid));
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.active !== true)
      throw new Error("Assigned task not found.");
    if (
      !isTaskTransitionAllowed(
        snap.data()?.status as TaskStatus,
        input.status,
      ) &&
      snap.data()?.status !== input.status
    )
      throw new Error("This task cannot move to In Progress.");
    tx.update(ref, {
      status: input.status,
      progress: input.progress,
      ...(input.actualEffortHours === undefined
        ? {}
        : { actualEffortHours: input.actualEffortHours }),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  await recordTaskEvent(actorUid, taskId, "TASK_PROGRESS_UPDATED", actorUid, {
    progress: input.progress,
  });
}

export async function submitTask(
  actorUid: string,
  taskId: string,
  noteInput: string,
) {
  const note = cleanText(noteInput, 5000, "Submission note");
  const db = getAdminFirestore();
  const ref = db
    .collection(assignmentsPath)
    .doc(assignmentIdFor(taskId, actorUid));
  const submissionRef = db.collection(submissionsPath).doc();
  await db.runTransaction(async (tx) => {
    const assignment = await tx.get(ref);
    if (!assignment.exists || assignment.data()?.active !== true)
      throw new Error("Assigned task not found.");
    const status = assignment.data()?.status as TaskStatus;
    if (status !== "in-progress" && status !== "revision-required")
      throw new Error(
        "Start the task or address requested revisions before submitting.",
      );
    const priorId = String(assignment.data()?.latestSubmissionId ?? "");
    const prior = priorId
      ? await tx.get(db.collection(submissionsPath).doc(priorId))
      : null;
    const revision = Number(prior?.data()?.revision ?? 0) + 1;
    tx.create(submissionRef, {
      taskId,
      assignmentId: ref.id,
      uid: actorUid,
      note,
      revision,
      status: "submitted",
      reviewerUid: "",
      feedback: "",
      createdAt: FieldValue.serverTimestamp(),
      reviewedAt: null,
    });
    tx.update(ref, {
      status: "under-review",
      progress: 100,
      latestSubmissionId: submissionRef.id,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  await recordTaskEvent(actorUid, taskId, "TASK_SUBMITTED", actorUid, {
    submissionId: submissionRef.id,
  });
  return { submissionId: submissionRef.id };
}

export async function reviewTaskSubmission(input: {
  actorUid: string;
  actorRole: string;
  taskId: string;
  assignmentId: string;
  decision: "approve" | "revision";
  feedback: string;
}) {
  const feedback = cleanText(
    input.feedback,
    5000,
    "Reviewer feedback",
    input.decision === "revision",
  );
  const db = getAdminFirestore();
  const assignmentRef = db.collection(assignmentsPath).doc(input.assignmentId);
  const result = await db.runTransaction(async (tx) => {
    const assignmentSnap = await tx.get(assignmentRef);
    if (
      !assignmentSnap.exists ||
      assignmentSnap.data()?.taskId !== input.taskId
    )
      throw new Error("Task assignment not found.");
    const assignment = assignmentDoc(
      assignmentSnap.id,
      assignmentSnap.data() ?? {},
    );
    const taskSnap = await tx.get(db.collection(tasksPath).doc(input.taskId));
    if (!taskSnap.exists) throw new Error("Task not found.");
    const task = taskDoc(taskSnap.id, taskSnap.data() ?? {});
    await assertTaskAccess(
      db,
      input.actorUid,
      input.actorRole,
      task,
      undefined,
    );
    if (!assignment.active || !task.assignedUids.includes(assignment.uid))
      throw new Error("This assignment is no longer active.");
    const canReview = canReviewTask({
      isSuperadmin: isSuperadmin(input.actorUid),
      isTeamLead: input.actorRole === "lead",
      isAssigned: assignment.uid === input.actorUid,
      sameLeadScope: input.actorRole === "lead",
      actorUid: input.actorUid,
      submitterUid: assignment.uid,
    });
    if (!canReview)
      throw new Error("You cannot review this member's submission.");
    if (assignment.status !== "under-review" || !assignment.latestSubmissionId)
      throw new Error("There is no submission awaiting review.");
    const submissionRef = db
      .collection(submissionsPath)
      .doc(assignment.latestSubmissionId);
    const submissionSnap = await tx.get(submissionRef);
    if (
      !submissionSnap.exists ||
      submissionSnap.data()?.uid !== assignment.uid ||
      submissionSnap.data()?.status !== "submitted"
    )
      throw new Error("This submission is no longer available for review.");
    const approved = input.decision === "approve";
    tx.update(submissionRef, {
      status: approved ? "approved" : "revision-required",
      reviewerUid: input.actorUid,
      feedback,
      reviewedAt: FieldValue.serverTimestamp(),
    });
    tx.update(assignmentRef, {
      status: approved ? "completed" : "revision-required",
      ...(approved ? { completedAt: FieldValue.serverTimestamp() } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return {
      uid: assignment.uid,
      title: String(taskSnap.data()?.title ?? "Team task"),
    };
  });
  const action =
    input.decision === "approve" ? "TASK_APPROVED" : "TASK_REVISION_REQUESTED";
  await recordTaskEvent(input.actorUid, input.taskId, action, result.uid);
  await notify(
    result.uid,
    result.title,
    input.decision === "approve"
      ? "Your submission was approved."
      : `Revisions were requested: ${feedback}`,
    input.taskId,
  );
}

export async function reassignTask(input: {
  actorUid: string;
  actorRole: string;
  taskId: string;
  assignedUids: string[];
}) {
  const db = getAdminFirestore();
  const taskRef = db.collection(tasksPath).doc(input.taskId);
  const taskSnap = await taskRef.get();
  if (!taskSnap.exists) throw new Error("Task not found.");
  const task = taskDoc(taskSnap.id, taskSnap.data() ?? {});
  await assertTaskAccess(db, input.actorUid, input.actorRole, task);
  if (!isSuperadmin(input.actorUid) && input.actorRole !== "lead")
    throw new Error("Only a team lead or superadmin can reassign tasks.");
  const people = await validateAssignees(
    db,
    input.actorUid,
    input.actorRole,
    input.assignedUids,
  );
  if (task.status === "cancelled")
    throw new Error("Cancelled tasks cannot be reassigned.");
  const nextUids = people.map((person) => person.uid);
  const previous = await db.runTransaction(async (tx) => {
    const currentSnap = await tx.get(taskRef);
    if (!currentSnap.exists) throw new Error("Task not found.");
    const currentTask = taskDoc(currentSnap.id, currentSnap.data() ?? {});
    if (
      currentTask.status === "cancelled" ||
      currentTask.assignedUids.join("|") !== task.assignedUids.join("|")
    )
      throw new Error("Task assignments changed. Reload and try again.");
    for (const uid of currentTask.assignedUids.filter(
      (value) => !nextUids.includes(value),
    ))
      tx.update(
        db.collection(assignmentsPath).doc(assignmentIdFor(task.id, uid)),
        {
          active: false,
          status: "cancelled",
          updatedAt: FieldValue.serverTimestamp(),
        },
      );
    for (const uid of nextUids.filter(
      (value) => !currentTask.assignedUids.includes(value),
    ))
      tx.set(
        db.collection(assignmentsPath).doc(assignmentIdFor(task.id, uid)),
        {
          taskId: task.id,
          uid,
          status: "assigned",
          progress: 0,
          active: true,
          latestSubmissionId: "",
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
      );
    tx.update(taskRef, {
      assignedUids: nextUids,
      status: "assigned",
      updatedAt: FieldValue.serverTimestamp(),
    });
    return currentTask.assignedUids;
  });
  await Promise.all([
    ...nextUids
      .filter((uid) => !previous.includes(uid))
      .map((uid) =>
        notify(uid, task.title, "You have been assigned a team task.", task.id),
      ),
    ...previous
      .filter((uid) => !nextUids.includes(uid))
      .map((uid) =>
        notify(
          uid,
          task.title,
          "You are no longer assigned to this team task.",
          task.id,
        ),
      ),
  ]);
  await Promise.all([
    ...previous
      .filter((uid) => !nextUids.includes(uid))
      .map((uid) =>
        recordTaskEvent(input.actorUid, task.id, "TASK_REASSIGNED", uid),
      ),
    ...nextUids
      .filter((uid) => !previous.includes(uid))
      .map((uid) =>
        recordTaskEvent(input.actorUid, task.id, "TASK_ASSIGNED", uid),
      ),
  ]);
  await recordTaskEvent(input.actorUid, task.id, "TASK_REASSIGNED", undefined, {
    assignedCount: nextUids.length,
  });
}

export async function updateTeamTask(input: {
  actorUid: string;
  actorRole: string;
  taskId: string;
  title: string;
  description: string;
  instructions: string;
  category: unknown;
  priority: unknown;
  startDate: string;
  dueDate: string;
  estimatedEffortHours: number;
  project: string;
}) {
  const title = cleanText(input.title, 140, "Task title", true);
  const description = cleanText(input.description, 3000, "Description");
  const instructions = cleanText(input.instructions, 10000, "Instructions");
  if (!isTaskCategory(input.category) || !isTaskPriority(input.priority))
    throw new Error("Choose a valid task category and priority.");
  if (
    !isValidTaskDate(input.startDate, true) ||
    !isValidTaskDate(input.dueDate, true) ||
    (input.startDate && input.dueDate && input.dueDate < input.startDate)
  )
    throw new Error("Enter valid task dates.");
  if (
    !Number.isFinite(input.estimatedEffortHours) ||
    input.estimatedEffortHours < 0 ||
    input.estimatedEffortHours > 1000
  )
    throw new Error("Estimated effort must be between 0 and 1,000 hours.");
  const db = getAdminFirestore();
  const ref = db.collection(tasksPath).doc(input.taskId);
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error("Task not found.");
    const task = taskDoc(snap.id, snap.data() ?? {});
    await assertTaskAccess(db, input.actorUid, input.actorRole, task);
    if (!isSuperadmin(input.actorUid) && input.actorRole !== "lead")
      throw new Error("Only a task manager can edit official task details.");
    if (task.status === "cancelled")
      throw new Error("Cancelled tasks cannot be edited.");
    tx.update(ref, {
      title,
      description,
      instructions,
      category: input.category,
      priority: input.priority,
      startDate: input.startDate,
      dueDate: input.dueDate,
      estimatedEffortHours: input.estimatedEffortHours,
      project: cleanText(input.project, 120, "Project"),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return {
      oldPriority: task.priority,
      oldDueDate: task.dueDate,
      assignees: task.assignedUids,
    };
  });
  const events: string[] = ["TASK_UPDATED"];
  if (result.oldPriority !== input.priority)
    events.push("TASK_PRIORITY_CHANGED");
  if (result.oldDueDate !== input.dueDate) events.push("TASK_DEADLINE_CHANGED");
  await Promise.all(
    events.map((action) =>
      recordTaskEvent(input.actorUid, input.taskId, action),
    ),
  );
  const targetActions: string[] = [];
  if (result.oldPriority !== input.priority)
    targetActions.push("TASK_PRIORITY_CHANGED");
  if (result.oldDueDate !== input.dueDate)
    targetActions.push("TASK_DEADLINE_CHANGED");
  await Promise.all(
    result.assignees.flatMap((uid) =>
      targetActions.map((action) =>
        recordTaskEvent(input.actorUid, input.taskId, action, uid),
      ),
    ),
  );
  if (
    result.oldPriority !== input.priority ||
    result.oldDueDate !== input.dueDate
  )
    await Promise.all(
      result.assignees.map((uid) =>
        notify(
          uid,
          title,
          `Task details changed. Priority: ${input.priority}; deadline: ${input.dueDate || "not set"}.`,
          input.taskId,
        ),
      ),
    );
}

export async function cancelTask(input: {
  actorUid: string;
  actorRole: string;
  taskId: string;
}) {
  const db = getAdminFirestore();
  const ref = db.collection(tasksPath).doc(input.taskId);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Task not found.");
  const task = taskDoc(snap.id, snap.data() ?? {});
  await assertTaskAccess(db, input.actorUid, input.actorRole, task);
  if (!isSuperadmin(input.actorUid) && input.actorRole !== "lead")
    throw new Error("Only a task manager can cancel a task.");
  const assignees = await db.runTransaction(async (tx) => {
    const currentSnap = await tx.get(ref);
    if (!currentSnap.exists) throw new Error("Task not found.");
    const current = taskDoc(currentSnap.id, currentSnap.data() ?? {});
    if (current.status === "cancelled") return [];
    tx.update(ref, {
      status: "cancelled",
      updatedAt: FieldValue.serverTimestamp(),
    });
    for (const uid of current.assignedUids)
      tx.update(
        db.collection(assignmentsPath).doc(assignmentIdFor(current.id, uid)),
        {
          active: false,
          status: "cancelled",
          updatedAt: FieldValue.serverTimestamp(),
        },
      );
    return current.assignedUids;
  });
  await Promise.all(
    assignees.map((uid) =>
      notify(uid, task.title, "This team task was cancelled.", task.id),
    ),
  );
  await recordTaskEvent(input.actorUid, task.id, "TASK_CANCELLED");
  await Promise.all(
    assignees.map((uid) =>
      recordTaskEvent(input.actorUid, task.id, "TASK_CANCELLED", uid),
    ),
  );
}

export async function addTaskComment(input: {
  actorUid: string;
  actorName: string;
  actorRole: string;
  taskId: string;
  kind: "comment" | "clarification";
  body: string;
}) {
  const body = cleanText(input.body, 3000, "Comment", true);
  const db = getAdminFirestore();
  const taskSnap = await db.collection(tasksPath).doc(input.taskId).get();
  if (!taskSnap.exists) throw new Error("Task not found.");
  const task = taskDoc(taskSnap.id, taskSnap.data() ?? {});
  const assignmentSnap = await db
    .collection(assignmentsPath)
    .doc(assignmentIdFor(task.id, input.actorUid))
    .get();
  await assertTaskAccess(
    db,
    input.actorUid,
    input.actorRole,
    task,
    assignmentSnap.exists
      ? assignmentDoc(assignmentSnap.id, assignmentSnap.data() ?? {})
      : undefined,
  );
  const ref = await db.collection(commentsPath).add({
    taskId: input.taskId,
    assignmentId: assignmentSnap.id ?? "",
    authorUid: input.actorUid,
    authorName: input.actorName.slice(0, 80),
    body,
    kind: input.kind,
    createdAt: FieldValue.serverTimestamp(),
  });
  await recordTaskEvent(
    input.actorUid,
    input.taskId,
    input.kind === "clarification"
      ? "TASK_CLARIFICATION_REQUESTED"
      : "TASK_COMMENT_ADDED",
    input.actorUid,
    { commentId: ref.id },
  );
  return { id: ref.id };
}

export async function recordTaskEvent(
  actorUid: string,
  taskId: string,
  action: string,
  targetUid?: string,
  details?: Record<string, string | number | boolean>,
) {
  const db = getAdminFirestore();
  const correlationId = randomUUID();
  await writeTaskActivity(db, taskId, {
    actorUid,
    targetUid,
    action,
    ...(details ? { details } : {}),
  });
  await audit({ actorUid, action, taskId, targetUid, correlationId });
}

export async function listPersonalTodos(uid: string) {
  const snapshot = await getAdminFirestore()
    .collection(todosPath)
    .where("uid", "==", uid)
    .limit(100)
    .get();
  return snapshot.docs
    .map(
      (doc): PersonalTodo => ({
        id: doc.id,
        uid: String(doc.data().uid ?? ""),
        title: String(doc.data().title ?? ""),
        description: String(doc.data().description ?? ""),
        category: (doc.data().category ?? "other") as TodoCategory,
        priority: (doc.data().priority ?? "medium") as TaskPriority,
        dueDate: String(doc.data().dueDate ?? ""),
        completed: doc.data().completed === true,
        archived: doc.data().archived === true,
        createdAt: iso(doc.data().createdAt),
        updatedAt: iso(doc.data().updatedAt),
        completedAt: iso(doc.data().completedAt),
      }),
    )
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}
function validateTodo(input: {
  title: unknown;
  description: unknown;
  category: unknown;
  priority: unknown;
  dueDate: unknown;
}) {
  const title = cleanText(input.title, 140, "Todo title", true);
  const description = cleanText(input.description, 3000, "Description");
  if (!isTaskCategory(input.category) || !isTaskPriority(input.priority))
    throw new Error("Choose a valid todo category and priority.");
  if (
    typeof input.dueDate !== "string" ||
    !isValidTaskDate(input.dueDate, true)
  )
    throw new Error("Enter a valid todo deadline.");
  return {
    title,
    description,
    category: input.category,
    priority: input.priority,
    dueDate: input.dueDate,
  };
}
export async function savePersonalTodo(input: {
  uid: string;
  id?: string;
  title: unknown;
  description: unknown;
  category: unknown;
  priority: unknown;
  dueDate: unknown;
}) {
  const data = validateTodo(input);
  const db = getAdminFirestore();
  const ref = input.id
    ? db.collection(todosPath).doc(input.id)
    : db.collection(todosPath).doc();
  if (input.id) {
    const current = await ref.get();
    if (
      !current.exists ||
      !isTodoOwner(String(current.data()?.uid ?? ""), input.uid)
    )
      throw new Error("Todo not found.");
  }
  await ref.set(
    {
      ...data,
      uid: input.uid,
      updatedAt: FieldValue.serverTimestamp(),
      ...(input.id
        ? {}
        : {
            completed: false,
            archived: false,
            createdAt: FieldValue.serverTimestamp(),
            completedAt: null,
          }),
    },
    { merge: true },
  );
  await audit({
    actorUid: input.uid,
    action: input.id ? "PERSONAL_TODO_UPDATED" : "PERSONAL_TODO_CREATED",
    todoId: ref.id,
    correlationId: randomUUID(),
  });
  return { id: ref.id };
}
export async function togglePersonalTodo(
  uid: string,
  id: string,
  completed: boolean,
) {
  const db = getAdminFirestore();
  const ref = db.collection(todosPath).doc(id);
  const snap = await ref.get();
  if (!snap.exists || !isTodoOwner(String(snap.data()?.uid ?? ""), uid))
    throw new Error("Todo not found.");
  await ref.update({
    completed,
    completedAt: completed ? FieldValue.serverTimestamp() : null,
    updatedAt: FieldValue.serverTimestamp(),
  });
  await audit({
    actorUid: uid,
    action: completed ? "PERSONAL_TODO_COMPLETED" : "PERSONAL_TODO_UPDATED",
    todoId: id,
    correlationId: randomUUID(),
  });
}
export async function archivePersonalTodo(
  uid: string,
  id: string,
  archived: boolean,
) {
  const ref = getAdminFirestore().collection(todosPath).doc(id);
  const snap = await ref.get();
  if (!snap.exists || !isTodoOwner(String(snap.data()?.uid ?? ""), uid))
    throw new Error("Todo not found.");
  await ref.update({ archived, updatedAt: FieldValue.serverTimestamp() });
  await audit({
    actorUid: uid,
    action: archived ? "PERSONAL_TODO_ARCHIVED" : "PERSONAL_TODO_UPDATED",
    todoId: id,
    correlationId: randomUUID(),
  });
}
export async function deletePersonalTodo(uid: string, id: string) {
  const ref = getAdminFirestore().collection(todosPath).doc(id);
  const snap = await ref.get();
  if (!snap.exists || !isTodoOwner(String(snap.data()?.uid ?? ""), uid))
    throw new Error("Todo not found.");
  await ref.delete();
  await audit({
    actorUid: uid,
    action: "PERSONAL_TODO_DELETED",
    todoId: id,
    correlationId: randomUUID(),
  });
}

export async function getMemberTaskStats(uid: string) {
  const [assignments, todos] = await Promise.all([
    getAdminFirestore()
      .collection(assignmentsPath)
      .where("uid", "==", uid)
      .where("active", "==", true)
      .limit(200)
      .get(),
    getAdminFirestore()
      .collection(todosPath)
      .where("uid", "==", uid)
      .limit(100)
      .get(),
  ]);
  const now = new Date().toISOString().slice(0, 10);
  const rows = assignments.docs.map((doc) => doc.data());
  const dueDates = await Promise.all(
    assignments.docs.map((doc) =>
      getAdminFirestore()
        .collection(tasksPath)
        .doc(String(doc.data().taskId))
        .get(),
    ),
  );
  return {
    total: rows.length,
    pending: rows.filter((row) =>
      ["assigned", "accepted"].includes(String(row.status)),
    ).length,
    inProgress: rows.filter(
      (row) =>
        row.status === "in-progress" || row.status === "revision-required",
    ).length,
    underReview: rows.filter((row) => row.status === "under-review").length,
    completed: rows.filter((row) => row.status === "completed").length,
    overdue: dueDates.filter(
      (doc, index) =>
        doc.exists &&
        String(doc.data()?.dueDate ?? "") < now &&
        rows[index]?.status !== "completed" &&
        rows[index]?.active === true,
    ).length,
    todoTotal: todos.docs.filter((doc) => doc.data().archived !== true).length,
    todoCompleted: todos.docs.filter(
      (doc) => doc.data().archived !== true && doc.data().completed === true,
    ).length,
  };
}

export async function listMemberProductivityTasks(uid: string) {
  const db = getAdminFirestore();
  const assignments = await db
    .collection(assignmentsPath)
    .where("uid", "==", uid)
    .where("active", "==", true)
    .get();
  const rows = await Promise.all(
    assignments.docs.map(async (document) => {
      const assignment = assignmentDoc(document.id, document.data());
      const taskSnapshot = await db
        .collection(tasksPath)
        .doc(assignment.taskId)
        .get();
      if (!taskSnapshot.exists) return null;
      return {
        task: taskDoc(taskSnapshot.id, taskSnapshot.data() ?? {}),
        assignment,
      };
    }),
  );
  return rows
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .sort((first, second) =>
      second.assignment.updatedAt.localeCompare(first.assignment.updatedAt),
    );
}

export async function getRecentMemberTaskActivity(uid: string) {
  const db = getAdminFirestore();
  const assignmentPage = await db
    .collection(assignmentsPath)
    .where("uid", "==", uid)
    .limit(100)
    .get();
  const taskIds = [
    ...new Set(
      assignmentPage.docs
        .map((doc) => String(doc.data().taskId ?? ""))
        .filter(Boolean),
    ),
  ];
  const chunks = Array.from(
    { length: Math.ceil(taskIds.length / 30) },
    (_unused, index) => taskIds.slice(index * 30, index * 30 + 30),
  );
  const pages = await Promise.all(
    chunks.map((ids) =>
      db
        .collection(activityPath)
        .where("taskId", "in", ids)
        .orderBy("createdAt", "desc")
        .limit(30)
        .get(),
    ),
  );
  return pages
    .flatMap((page) =>
      page.docs.map((doc) => ({
        id: doc.id,
        taskId: String(doc.data().taskId ?? ""),
        action: String(doc.data().action ?? "Task updated"),
        createdAt: iso(doc.data().createdAt),
      })),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 10);
}

export async function getTeamTaskAnalytics(
  actorUid: string,
  actorRole: string,
  cursor = "",
) {
  const db = getAdminFirestore();
  const actorTeam = await getTeamEntry(db, actorUid);
  const group = String(actorTeam?.data().group ?? "");
  if (!isSuperadmin(actorUid) && (actorRole !== "lead" || !group))
    throw new Error(
      "Team productivity access is restricted to leads and the configured superadmin.",
    );
  let tasks: TeamTask[];
  let nextCursor = "";
  if (isSuperadmin(actorUid)) {
    let query = db.collection(tasksPath).orderBy("createdAt", "desc");
    if (cursor) {
      const cursorDoc = await db.collection(tasksPath).doc(cursor).get();
      if (cursorDoc.exists) query = query.startAfter(cursorDoc);
    }
    const page = await query.limit(51).get();
    tasks = page.docs.slice(0, 50).map((doc) => taskDoc(doc.id, doc.data()));
    nextCursor = page.docs.length > 50 ? (tasks.at(-1)?.id ?? "") : "";
  } else {
    const scoped = await listLeadTasksInGroup(db, actorUid, group);
    const cursorIndex = cursor
      ? scoped.findIndex((task) => task.id === cursor)
      : -1;
    const start = cursorIndex >= 0 ? cursorIndex + 1 : 0;
    tasks = scoped.slice(start, start + 50);
    nextCursor = scoped.length > start + 50 ? (tasks.at(-1)?.id ?? "") : "";
  }
  const hasNextPage = Boolean(nextCursor);
  const assignments = await Promise.all(
    tasks.map((task) =>
      db
        .collection(assignmentsPath)
        .where("taskId", "==", task.id)
        .limit(101)
        .get(),
    ),
  );
  const rows = assignments.flatMap((snap) =>
    snap.docs.map((doc) => assignmentDoc(doc.id, doc.data())),
  );
  const groups = await Promise.all(
    rows.map(async (assignment) => {
      const [profile, team] = await Promise.all([
        db.doc(gdgPaths.user(assignment.uid)).get(),
        getTeamEntry(db, assignment.uid),
      ]);
      return {
        taskId: assignment.taskId,
        title:
          tasks.find((task) => task.id === assignment.taskId)?.title ??
          "Untitled task",
        dueDate:
          tasks.find((task) => task.id === assignment.taskId)?.dueDate ?? "",
        uid: assignment.uid,
        name: String(
          profile.data()?.displayName ?? team?.data().name ?? "Member",
        ),
        department: String(team?.data().group ?? "Unassigned"),
        status: assignment.status,
        priority:
          tasks.find((task) => task.id === assignment.taskId)?.priority ??
          "medium",
      };
    }),
  );
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = tasks
    .filter((task) => task.dueDate >= today && task.status !== "cancelled")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 8);
  return {
    tasks,
    upcoming,
    nextCursor: hasNextPage ? nextCursor : "",
    assignments: rows,
    rows: groups,
    totals: {
      total: tasks.length,
      assigned: rows.filter((row) => row.status === "assigned").length,
      inProgress: rows.filter((row) => row.status === "in-progress").length,
      underReview: rows.filter((row) => row.status === "under-review").length,
      completed: rows.filter((row) => row.status === "completed").length,
      overdue: rows.filter((row) => {
        const task = tasks.find((item) => item.id === row.taskId);
        return (
          task?.dueDate &&
          task.dueDate < today &&
          !["completed", "cancelled"].includes(row.status)
        );
      }).length,
      priority: Object.fromEntries(
        ["low", "medium", "high", "urgent"].map((priority) => [
          priority,
          tasks.filter((task) => task.priority === priority).length,
        ]),
      ),
      status: Object.fromEntries(
        [
          "assigned",
          "accepted",
          "in-progress",
          "under-review",
          "revision-required",
          "completed",
          "cancelled",
        ].map((status) => [
          status,
          rows.filter((row) => row.status === status).length,
        ]),
      ),
    },
  };
}

export async function getDashboardTeamTaskSummary(
  actorUid: string,
  actorRole: string,
) {
  const db = getAdminFirestore();
  const superadmin = isSuperadmin(actorUid);
  const actorTeam = superadmin ? null : await getTeamEntry(db, actorUid);
  const group = String(actorTeam?.data().group ?? "");
  if (!superadmin && (actorRole !== "lead" || !group))
    throw new Error(
      "Team task summary is restricted to leads and the superadmin.",
    );
  const tasks = superadmin
    ? (
        await db.collection(tasksPath).orderBy("createdAt", "desc").get()
      ).docs.map((doc) => taskDoc(doc.id, doc.data()))
    : await listLeadTasksInGroup(db, actorUid, group);
  const taskById = new Map(tasks.map((task) => [task.id, task]));
  const ids = tasks.map((task) => task.id);
  const chunks = Array.from(
    { length: Math.ceil(ids.length / 30) },
    (_unused, index) => ids.slice(index * 30, index * 30 + 30),
  );
  const assignmentPages = await Promise.all(
    chunks.map((taskIds) =>
      db.collection(assignmentsPath).where("taskId", "in", taskIds).get(),
    ),
  );
  const assignments = assignmentPages.flatMap((page) =>
    page.docs.map((doc) => assignmentDoc(doc.id, doc.data())),
  );
  const today = new Date().toISOString().slice(0, 10);
  return {
    totalTasks: tasks.length,
    totalAssignments: assignments.filter((item) => item.active).length,
    inProgress: assignments.filter(
      (item) => item.active && item.status === "in-progress",
    ).length,
    underReview: assignments.filter(
      (item) => item.active && item.status === "under-review",
    ).length,
    completed: assignments.filter(
      (item) => item.active && item.status === "completed",
    ).length,
    overdue: assignments.filter((item) => {
      const task = taskById.get(item.taskId);
      return (
        item.active &&
        task?.dueDate &&
        task.dueDate < today &&
        !["completed", "cancelled"].includes(item.status)
      );
    }).length,
  };
}
