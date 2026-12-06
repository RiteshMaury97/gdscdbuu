"use server";
import { FieldValue } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { getAdminFirestore, requireRole } from "@/lib/auth/server";

async function staff() {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) throw new Error("Admin or lead access is required.");
  return actor;
}
function db() { return getAdminFirestore(); }
async function record(action: string, actor: { uid: string }, targetUid: string, before: unknown, after: unknown) {
  await db().collection("auditLog").add({ action, actorUid: actor.uid, targetUid, before, after, createdAt: FieldValue.serverTimestamp() });
}
export async function updateMemberRole(uid: string, nextRole: string) {
  const actor = await staff();
  if (uid === actor.uid) throw new Error("You cannot change your own role.");
  if (!(["member", "core", "lead", "admin"] as string[]).includes(nextRole)) throw new Error("Choose a valid role.");
  const adminActor = actor.role === "admin";
  if (!adminActor && (nextRole === "lead" || nextRole === "admin")) throw new Error("Only an admin can grant or remove lead/admin roles.");
  const ref = db().collection("users").doc(uid);
  const before = await ref.get();
  if (!before.exists) throw new Error("Member not found.");
  const oldRole = String(before.data()?.role ?? "member");
  if (!adminActor && ["admin", "lead"].includes(oldRole)) throw new Error("Only an admin can change a lead or admin role.");
  if (oldRole === "admin" && nextRole !== "admin") {
    const admins = await db().collection("users").where("role", "==", "admin").get();
    if (admins.size <= 1) throw new Error("You cannot remove the last admin.");
  }
  await ref.update({ role: nextRole, updatedAt: FieldValue.serverTimestamp() });
  await record("role_changed", actor, uid, { role: oldRole }, { role: nextRole });
  await getAuth().setCustomUserClaims(uid, { role: nextRole });
  return { role: nextRole };
}
export async function updateMemberStatus(uid: string, status: "active" | "suspended", reason = "") {
  const actor = await staff();
  if (uid === actor.uid && status === "suspended") throw new Error("You cannot suspend your own account.");
  const auth = getAuth(); const ref = db().collection("users").doc(uid); const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error("Member not found.");
  const oldStatus = String(snapshot.data()?.status ?? "active"); const role = String(snapshot.data()?.role ?? "member");
  if (status === "suspended" && role === "admin") {
    const admins = await db().collection("users").where("role", "==", "admin").get();
    if (admins.docs.filter((doc) => doc.data().status !== "suspended").length <= 1) throw new Error("You cannot suspend the last active admin.");
  }
  await auth.updateUser(uid, { disabled: status === "suspended" });
  await ref.update({ status, ...(status === "suspended" ? { suspendedReason: reason.slice(0, 300), suspendedAt: FieldValue.serverTimestamp(), suspendedBy: actor.uid } : { suspendedReason: FieldValue.delete(), suspendedAt: FieldValue.delete(), suspendedBy: FieldValue.delete() }), updatedAt: FieldValue.serverTimestamp() });
  await record(status === "suspended" ? "member_suspended" : "member_reactivated", actor, uid, { status: oldStatus }, { status, reason: reason.slice(0, 300) });
  return { status };
}
export async function addMemberNote(uid: string, text: string) {
  const actor = await staff(); const clean = text.trim();
  if (!clean || clean.length > 2000) throw new Error("Notes must contain 1–2,000 characters.");
  const ref = db().collection("users").doc(uid);
  await ref.collection("adminNotes").add({ text: clean, authorUid: actor.uid, authorName: actor.name, createdAt: FieldValue.serverTimestamp() });
  await record("note_added", actor, uid, null, { length: clean.length });
}
