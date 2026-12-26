import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { gdgPaths } from "@/lib/firestore-paths";
import { FieldValue } from "firebase-admin/firestore";
import { logInvitationActivity, normalizeEmail } from "@/lib/invitations";
import InvitationManager, {
  type InvitationRow,
} from "./_components/InvitationManager";

export const metadata: Metadata = { title: "Invitations" };
export const dynamic = "force-dynamic";

export type PublicInvitationCandidate = {
  id: string;
  name: string;
  title: string;
  email: string;
};

const dateValue = (value: unknown) => {
  if (value instanceof Date) return value.toISOString();
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  )
    return (value.toDate as () => Date)().toISOString();
  return null;
};

export default async function InvitationsPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const actor = await requireUser();
  if (!isSuperadmin(actor.uid)) redirect("/forbidden");
  const { cursor } = await searchParams;
  const db = getAdminFirestore();
  let query = db
    .collection(gdgPaths.invitations())
    .orderBy("createdAt", "desc");
  if (cursor && /^[A-Za-z0-9_-]{1,150}$/.test(cursor)) {
    const snap = await db.collection(gdgPaths.invitations()).doc(cursor).get();
    if (snap.exists) query = query.startAfter(snap);
  }
  const snapshot = await query.limit(100).get();
  const publicTeam = await db
    .collection("platforms/gdg/teamMembers")
    .where("visible", "==", true)
    .limit(100)
    .get();
  const candidates: PublicInvitationCandidate[] = [...publicTeam.docs]
    .filter((doc) => {
      const member = doc.data();
      return (
        member.uid !== actor.uid &&
        normalizeEmail(String(member.email ?? "")) !==
          normalizeEmail(actor.email)
      );
    })
    .sort(
      (left, right) =>
        Number(left.data().order ?? 0) - Number(right.data().order ?? 0),
    )
    .map((doc) => {
      const member = doc.data();
      return {
        id: doc.id,
        name: String(member.name ?? "Team member"),
        title: String(member.titleRole ?? "Member"),
        email: String(member.email ?? ""),
      };
    });
  const members = await Promise.all(
    snapshot.docs.map((doc) =>
      db
        .collection("platforms/gdg/teamMembers")
        .doc(String(doc.data().memberId ?? ""))
        .get(),
    ),
  );
  const rows: InvitationRow[] = await Promise.all(
    snapshot.docs.map(async (doc, index) => {
      const data = doc.data();
      const member = members[index].data() ?? {};
      const expiresAt = dateValue(data.expiresAt);
      let status = String(data.status ?? "pending");
      if (
        ["pending", "sent", "failed"].includes(status) &&
        expiresAt &&
        new Date(expiresAt).getTime() <= Date.now()
      ) {
        status = "expired";
        const changed = await db
          .runTransaction(async (transaction) => {
            const current = await transaction.get(doc.ref);
            if (
              ["pending", "sent", "failed"].includes(
                String(current.data()?.status ?? ""),
              ) &&
              dateValue(current.data()?.expiresAt) &&
              new Date(dateValue(current.data()?.expiresAt)!).getTime() <=
                Date.now()
            ) {
              transaction.update(doc.ref, {
                status: "expired",
                updatedAt: FieldValue.serverTimestamp(),
              });
              return true;
            }
            return false;
          })
          .catch(() => false);
        if (changed)
          await logInvitationActivity({
            action: "invitation_expired",
            actorUid: "system",
            targetId: doc.id,
            email: String(data.normalizedEmail ?? ""),
            success: true,
            description: "Invitation expired.",
          }).catch(() => undefined);
      }
      return {
        id: doc.id,
        name: String(member.name ?? "Member"),
        email: String(data.normalizedEmail ?? ""),
        title: String(data.title ?? member.titleRole ?? "Member"),
        platform: String(data.platform ?? "gdg"),
        status,
        delivery: String(data.delivery?.status ?? "pending"),
        createdAt: dateValue(data.createdAt),
        expiresAt,
        redeemedAt: dateValue(data.redeemedAt),
      };
    }),
  );
  const nextCursor =
    snapshot.size === 100 ? snapshot.docs.at(-1)?.id : undefined;
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-mute">GDG on Campus DBUU</p>
          <h1 className="mt-1 text-3xl font-semibold text-ink">Invitations</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-mute">
            Create a GDG member record and send a private, one-time invitation.
          </p>
        </div>
        <Link
          href="/admin/members"
          className="rounded-full border border-line px-4 py-2 text-sm"
        >
          Member directory
        </Link>
      </header>
      <InvitationManager initialRows={rows} candidates={candidates} />
      {nextCursor && (
        <div className="flex justify-end">
          <Link
            href={`/admin/invitations?cursor=${nextCursor}`}
            className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue"
          >
            Next 100
          </Link>
        </div>
      )}
    </main>
  );
}
