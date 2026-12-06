import { FieldPath } from "firebase-admin/firestore";
import { getAdminFirestore, requireRole } from "@/lib/auth/server";
import { MemberDirectory, type AdminMember } from "./_components/MemberDirectory";

export default async function AdminMembersPage() {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) return null;
  const snapshot = await getAdminFirestore().collection("users").orderBy(FieldPath.documentId()).limit(250).get();
  const members: AdminMember[] = snapshot.docs.map((doc) => {
    const d = doc.data();
    const iso = (value: unknown) => value && typeof (value as { toDate?: unknown }).toDate === "function" ? (value as { toDate: () => Date }).toDate().toISOString() : null;
    const complete = Boolean(d.displayName && d.email && d.enrollmentNo && d.course && d.branch && Number(d.year) > 0);
    return { uid: doc.id, name: String(d.displayName ?? "Member"), email: String(d.email ?? ""), photoURL: String(d.photoURL ?? ""), enrollmentNo: String(d.enrollmentNo ?? ""), course: String(d.course ?? ""), branch: String(d.branch ?? ""), year: Number(d.year ?? 0), role: String(d.role ?? "member"), status: String(d.status ?? "active"), events: Array.isArray(d.eventsAttended) ? d.eventsAttended.length : 0, joinedAt: iso(d.createdAt), lastActiveAt: iso(d.lastActiveAt), complete, newsletter: Boolean(d.newsletter) };
  });
  return <MemberDirectory initialMembers={members} actor={{ uid: actor.uid, role: actor.role }} />;
}
