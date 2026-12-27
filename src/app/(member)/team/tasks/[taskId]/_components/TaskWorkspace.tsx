"use client";
import { useState } from "react";
import type {
  TaskAssignment,
  TaskCategory,
  TaskComment,
  TaskPriority,
  TaskSubmission,
  TeamTask,
} from "@/lib/tasks";
import { TASK_CATEGORIES, TASK_PRIORITIES } from "@/lib/tasks";
import type { TaskMemberOption } from "@/app/(member)/admin/tasks/_components/TaskManager";
import {
  acceptTaskAction,
  addTaskCommentAction,
  cancelTaskAction,
  reassignTaskAction,
  reviewTaskSubmissionAction,
  submitTaskAction,
  updateTeamTaskAction,
  updateTaskProgressAction,
} from "@/app/(member)/tasks.actions";

type Detail = {
  task: TeamTask;
  assignment: TaskAssignment | null;
  assignments: TaskAssignment[];
  submissions: TaskSubmission[];
  comments: TaskComment[];
};
export default function TaskWorkspace({
  detail,
  actorUid,
  manager,
  members,
}: {
  detail: Detail;
  actorUid: string;
  manager: boolean;
  members: TaskMemberOption[];
}) {
  const [progress, setProgress] = useState(detail.assignment?.progress ?? 0);
  const [effort, setEffort] = useState(
    detail.assignment?.actualEffortHours ?? 0,
  );
  const [note, setNote] = useState("");
  const [comment, setComment] = useState("");
  const [kind, setKind] = useState<"comment" | "clarification">("comment");
  const [selected, setSelected] = useState(detail.task.assignedUids);
  const [taskEdit, setTaskEdit] = useState({
    title: detail.task.title,
    description: detail.task.description,
    instructions: detail.task.instructions,
    category: detail.task.category,
    priority: detail.task.priority,
    startDate: detail.task.startDate,
    dueDate: detail.task.dueDate,
    estimatedEffortHours: detail.task.estimatedEffortHours,
    project: detail.task.project,
  });
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const task = detail.task;
  const own = detail.assignment;
  const latestFor = (assignmentId: string) =>
    detail.submissions
      .filter((item) => item.assignmentId === assignmentId)
      .at(-1);
  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(success);
      window.location.reload();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Task update failed.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-line bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gblue">
              {task.category} · {task.priority}
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-ink">
              {task.title}
            </h1>
            <p className="mt-2 text-sm text-mute">
              Status:{" "}
              <span className="capitalize">{own?.status ?? task.status}</span>
              {task.dueDate ? ` · Due ${task.dueDate}` : ""}
              {task.project ? ` · ${task.project}` : ""}
            </p>
          </div>
          {manager && task.status !== "cancelled" && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                window.confirm("Cancel this task for all assignees?") &&
                void run(() => cancelTaskAction(task.id), "Task cancelled.")
              }
              className="rounded-full border border-line px-4 py-2 text-sm text-gred"
            >
              Cancel task
            </button>
          )}
        </div>
        <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-ink">
          {task.description}
        </p>
        {task.instructions && (
          <section className="mt-5 border-t border-line pt-4">
            <h2 className="font-semibold">Instructions</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-mute">
              {task.instructions}
            </p>
          </section>
        )}
        <div className="mt-4 flex flex-wrap gap-4 text-sm text-mute">
          <span>Start: {task.startDate || "Not set"}</span>
          <span>Deadline: {task.dueDate || "Not set"}</span>
          <span>Estimate: {task.estimatedEffortHours || "Not set"} hours</span>
        </div>
      </header>
      {manager && (
        <section className="space-y-3 rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold">Assignments and review</h2>
          <details className="rounded-xl border border-line p-4">
            <summary className="cursor-pointer text-sm font-semibold">
              Edit task details
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium sm:col-span-2">
                Title
                <input
                  value={taskEdit.title}
                  onChange={(event) =>
                    setTaskEdit({ ...taskEdit, title: event.target.value })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3"
                />
              </label>
              <label className="text-sm font-medium">
                Priority
                <select
                  value={taskEdit.priority}
                  onChange={(event) =>
                    setTaskEdit({
                      ...taskEdit,
                      priority: event.target.value as TaskPriority,
                    })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3"
                >
                  {TASK_PRIORITIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Category
                <select
                  value={taskEdit.category}
                  onChange={(event) =>
                    setTaskEdit({
                      ...taskEdit,
                      category: event.target.value as TaskCategory,
                    })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3"
                >
                  {TASK_CATEGORIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Start date
                <input
                  type="date"
                  value={taskEdit.startDate}
                  onChange={(event) =>
                    setTaskEdit({ ...taskEdit, startDate: event.target.value })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3"
                />
              </label>
              <label className="text-sm font-medium">
                Due date
                <input
                  type="date"
                  value={taskEdit.dueDate}
                  onChange={(event) =>
                    setTaskEdit({ ...taskEdit, dueDate: event.target.value })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3"
                />
              </label>
              <label className="text-sm font-medium">
                Estimated hours
                <input
                  type="number"
                  min="0"
                  max="1000"
                  value={taskEdit.estimatedEffortHours}
                  onChange={(event) =>
                    setTaskEdit({
                      ...taskEdit,
                      estimatedEffortHours: Number(event.target.value),
                    })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3"
                />
              </label>
              <label className="text-sm font-medium">
                Project
                <input
                  value={taskEdit.project}
                  onChange={(event) =>
                    setTaskEdit({ ...taskEdit, project: event.target.value })
                  }
                  className="mt-1 h-10 w-full rounded-lg border border-line bg-paper px-3"
                />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Description
                <textarea
                  value={taskEdit.description}
                  onChange={(event) =>
                    setTaskEdit({
                      ...taskEdit,
                      description: event.target.value,
                    })
                  }
                  rows={3}
                  className="mt-1 block w-full rounded-lg border border-line bg-paper p-3"
                />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Instructions
                <textarea
                  value={taskEdit.instructions}
                  onChange={(event) =>
                    setTaskEdit({
                      ...taskEdit,
                      instructions: event.target.value,
                    })
                  }
                  rows={4}
                  className="mt-1 block w-full rounded-lg border border-line bg-paper p-3"
                />
              </label>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run(
                  () => updateTeamTaskAction({ taskId: task.id, ...taskEdit }),
                  "Task details updated.",
                )
              }
              className="mt-3 rounded-full border border-line px-4 py-2 text-sm"
            >
              Save task details
            </button>
          </details>
          {detail.assignments.map((assignment) => {
            const submission = latestFor(assignment.id);
            return (
              <article
                key={assignment.id}
                className="rounded-xl border border-line p-4"
              >
                <p className="text-sm font-semibold">
                  Member {assignment.uid.slice(0, 8)} ·{" "}
                  <span className="capitalize">{assignment.status}</span> ·{" "}
                  {assignment.progress}%
                </p>
                {submission && (
                  <div className="mt-3 space-y-2">
                    <p className="whitespace-pre-wrap text-sm">
                      Submission {submission.revision}:{" "}
                      {submission.note || "No note"}
                    </p>
                    {submission.feedback && (
                      <p className="rounded-lg bg-wash p-3 text-sm">
                        Reviewer feedback: {submission.feedback}
                      </p>
                    )}
                    {submission.status === "submitted" &&
                      assignment.uid !== actorUid && (
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={feedback}
                            onChange={(event) =>
                              setFeedback(event.target.value)
                            }
                            placeholder="Feedback (required for revision)"
                            className="min-w-56 flex-1 rounded-xl border border-line bg-paper px-3 py-2 text-sm"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void run(
                                () =>
                                  reviewTaskSubmissionAction({
                                    taskId: task.id,
                                    assignmentId: assignment.id,
                                    decision: "approve",
                                    feedback,
                                  }),
                                "Submission approved.",
                              )
                            }
                            className="rounded-full bg-ggreen px-4 py-2 text-sm font-semibold text-on-ink"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busy || !feedback.trim()}
                            onClick={() =>
                              void run(
                                () =>
                                  reviewTaskSubmissionAction({
                                    taskId: task.id,
                                    assignmentId: assignment.id,
                                    decision: "revision",
                                    feedback,
                                  }),
                                "Revision requested.",
                              )
                            }
                            className="rounded-full border border-line px-4 py-2 text-sm"
                          >
                            Request revision
                          </button>
                        </div>
                      )}
                  </div>
                )}
              </article>
            );
          })}
          <label className="block text-sm font-medium">
            Reassign to members
            <select
              multiple
              value={selected}
              onChange={(event) =>
                setSelected(
                  [...event.currentTarget.selectedOptions].map(
                    (option) => option.value,
                  ),
                )
              }
              className="mt-1 block min-h-28 w-full rounded-xl border border-line bg-paper px-3 py-2"
            >
              {members.map((member) => (
                <option key={member.uid} value={member.uid}>
                  {member.name} · {member.group}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={busy || selected.length === 0}
            onClick={() =>
              window.confirm("Save this assignment list?") &&
              void run(
                () => reassignTaskAction(task.id, selected),
                "Assignments updated.",
              )
            }
            className="rounded-full border border-line px-4 py-2 text-sm"
          >
            Save assignments
          </button>
        </section>
      )}
      {own && (
        <section className="space-y-4 rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold">Your task progress</h2>
          {own.status === "assigned" && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run(() => acceptTaskAction(task.id), "Task accepted.")
              }
              className="rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
            >
              Accept task
            </button>
          )}
          {["accepted", "in-progress", "revision-required"].includes(
            own.status,
          ) && (
            <>
              <label className="block text-sm font-medium">
                Progress: {progress}%
                <input
                  type="range"
                  min="0"
                  max="99"
                  value={progress}
                  onChange={(event) => setProgress(Number(event.target.value))}
                  className="mt-2 block w-full accent-gblue"
                />
              </label>
              <label className="block text-sm font-medium">
                Actual effort hours
                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="0.5"
                  value={effort}
                  onChange={(event) => setEffort(Number(event.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-line bg-paper px-3"
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(
                    () =>
                      updateTaskProgressAction(task.id, {
                        progress,
                        actualEffortHours: effort,
                      }),
                    "Progress saved.",
                  )
                }
                className="rounded-full border border-line px-4 py-2 text-sm"
              >
                Save progress
              </button>
              <label className="block text-sm font-medium">
                Submission note
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  maxLength={5000}
                  rows={4}
                  className="mt-1 block w-full rounded-xl border border-line bg-paper p-3"
                />
              </label>
              <button
                type="button"
                disabled={busy || own.status === "accepted"}
                onClick={() =>
                  void run(
                    () => submitTaskAction(task.id, note),
                    "Submitted for review.",
                  )
                }
                className="rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
              >
                Submit for review
              </button>
            </>
          )}
        </section>
      )}
      {detail.submissions.filter((item) => item.uid === actorUid).length >
        0 && (
        <section className="space-y-3 rounded-2xl border border-line bg-card p-5">
          <h2 className="font-semibold">Your submission history</h2>
          {detail.submissions
            .filter((item) => item.uid === actorUid)
            .map((item) => (
              <article key={item.id} className="rounded-xl bg-wash p-3">
                <p className="text-xs capitalize text-mute">
                  Revision {item.revision} · {item.status} ·{" "}
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleString("en-IN", {
                        timeZone: "UTC",
                      })
                    : "Recently submitted"}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm">
                  {item.note || "No submission note."}
                </p>
                {item.feedback && (
                  <p className="mt-2 whitespace-pre-wrap text-sm">
                    Reviewer feedback: {item.feedback}
                  </p>
                )}
              </article>
            ))}
        </section>
      )}
      <section className="space-y-3 rounded-2xl border border-line bg-card p-5">
        <h2 className="font-semibold">Discussion and clarifications</h2>
        <div className="space-y-2">
          {detail.comments.map((item) => (
            <article key={item.id} className="rounded-xl bg-wash p-3">
              <p className="text-xs text-mute">
                {item.authorName} · {item.kind} ·{" "}
                {item.createdAt
                  ? new Date(item.createdAt).toLocaleString("en-IN", {
                      timeZone: "UTC",
                    })
                  : "Just now"}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{item.body}</p>
            </article>
          ))}
          {detail.comments.length === 0 && (
            <p className="text-sm text-mute">No discussion yet.</p>
          )}
        </div>
        <div className="grid gap-2 sm:grid-cols-[12rem_1fr_auto]">
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as typeof kind)}
            className="h-10 rounded-xl border border-line bg-paper px-3 text-sm"
          >
            <option value="comment">Comment</option>
            <option value="clarification">Ask for clarification</option>
          </select>
          <input
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={3000}
            placeholder="Write a task update"
            className="h-10 rounded-xl border border-line bg-paper px-3 text-sm"
          />
          <button
            type="button"
            disabled={busy || !comment.trim()}
            onClick={() =>
              void run(
                () =>
                  addTaskCommentAction({
                    taskId: task.id,
                    kind,
                    body: comment,
                  }),
                "Update posted.",
              )
            }
            className="rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
          >
            Post
          </button>
        </div>
      </section>
      {message && (
        <p
          role="status"
          className="rounded-xl border border-line bg-card p-4 text-sm"
        >
          {message}
        </p>
      )}
    </div>
  );
}
