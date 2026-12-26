import { FieldPath } from "firebase-admin/firestore";
import { getAdminFirestore, requireRole } from "@/lib/auth/server";
import {
  MemberDirectory,
  type AdminMember,
} from "./_components/MemberDirectory";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default async function AdminMembersPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) return null;
  const { cursor } = await searchParams;
  let query = getAdminFirestore()
    .collection("platforms/gdg/users")
    .orderBy(FieldPath.documentId());
  if (cursor) {
    const cursorDoc = await getAdminFirestore()
      .collection("platforms/gdg/users")
      .doc(cursor)
      .get();
    if (cursorDoc.exists) query = query.startAfter(cursorDoc);
  }
  const snapshot = await query.limit(50).get();
  const accessSnapshots = await Promise.all(
    snapshot.docs.map((member) =>
      getAdminFirestore().collection("platforms/gdg/userAccess").doc(member.id).get(),
    ),
  );
  const members: AdminMember[] = snapshot.docs.map((doc) => {
    const d = doc.data();
    const access = accessSnapshots.find((item) => item.id === doc.id)?.data();
    const iso = (value: unknown) =>
      value && typeof (value as { toDate?: unknown }).toDate === "function"
        ? (value as { toDate: () => Date }).toDate().toISOString()
        : null;
    const complete = Boolean(
      d.displayName &&
      d.email &&
      d.enrollmentNo &&
      d.course &&
      d.branch &&
      Number(d.year) > 0,
    );
    return {
      uid: doc.id,
      name: String(d.displayName ?? "Member"),
      email: String(d.email ?? ""),
      photoURL: String(d.photoURL ?? ""),
      enrollmentNo: String(d.enrollmentNo ?? ""),
      course: String(d.course ?? ""),
      branch: String(d.branch ?? ""),
      year: Number(d.year ?? 0),
      role: String(access?.organizations?.gdg?.role ?? d.role ?? "member"),
      status: String(
        access?.organizations?.gdg?.status ??
          access?.status ??
          d.status ??
          "active",
      ),
      events: Array.isArray(d.eventsAttended) ? d.eventsAttended.length : 0,
      joinedAt: iso(d.createdAt),
      lastActiveAt: iso(d.lastActiveAt),
      complete,
      newsletter: Boolean(d.newsletter),
    };
  });
  return (
    <>
      <MemberDirectory
        initialMembers={members}
        actor={{ uid: actor.uid, role: actor.role }}
      />
      <div className="mx-auto flex max-w-7xl justify-between px-4 pb-8 sm:px-7">
        <Link
          href="/admin/members"
          className="rounded-full border border-border px-4 py-2 text-sm"
        >
          First page
        </Link>
        {snapshot.size === 50 && (
          <Link
            href={`/admin/members?cursor=${snapshot.docs.at(-1)?.id}`}
            className="rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue"
          >
            Next 50 members
            <ArrowRight aria-hidden="true" className="ml-1 inline size-4" />
          </Link>
        )}
      </div>
    </>
  );
}
