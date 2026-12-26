"use server";
import { FieldValue } from "firebase-admin/firestore";
import { revalidatePath } from "next/cache";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";
import { isSuperadmin, SUPERADMIN_UID } from "@/lib/admin-access";
import { gdgPaths } from "@/lib/firestore-paths";
import {
  applyInvitationRateLimit,
  findAuthUserByEmail,
  firestoreInvitationStore,
  hasActiveInvitation,
  logInvitationActivity,
  normalizeEmail,
  type InvitationRole,
} from "@/lib/invitations";
import {
  canManageInvitations,
  hasDuplicateMemberEmail,
  isInvitationRole,
  isPublicInvitationCandidate,
} from "@/lib/invitation-policy";

async function requireSuperadmin() {
  const actor = await requireUser();
  if (!canManageInvitations(actor.uid, SUPERADMIN_UID))
    throw new Error("Only the configured superadmin can manage invitations.");
  return actor;
}

export async function createInvitedMember(input: {
  memberId: string;
  email: string;
  role: string;
}) {
  const actor = await requireSuperadmin();
  const memberId = String(input.memberId ?? "").trim();
  const email = normalizeEmail(String(input.email ?? ""));
  const role = String(input.role ?? "member");
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(memberId))
    throw new Error("Choose a public team member to invite.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    throw new Error("Enter a valid email address.");
  if (!isInvitationRole(role)) throw new Error("Choose an allowed GDG role.");
  const invitationRole = role as InvitationRole;
  const db = getAdminFirestore();
  const memberRef = db.collection("platforms/gdg/teamMembers").doc(memberId);
  const memberSnapshot = await memberRef.get();
  if (
    !memberSnapshot.exists ||
    !isPublicInvitationCandidate(
      memberId,
      memberSnapshot.id,
      memberSnapshot.data()?.visible === true,
    )
  )
    throw new Error(
      "Only a currently visible public team member can be invited.",
    );
  const member = memberSnapshot.data() ?? {};
  const name = String(member.name ?? "").trim();
  const title = String(member.titleRole ?? "Member").trim() || "Member";
  const department = String(member.department ?? member.group ?? "").trim();
  if (!name) throw new Error("The selected public team entry has no name.");

  const authUser = await findAuthUserByEmail(email);
  if (authUser && isSuperadmin(authUser.uid))
    return {
      success: false as const,
      error:
        "This account already has superadmin access and cannot receive a member invitation.",
    };
  if (await hasActiveInvitation(email))
    throw new Error(
      "An active invitation already exists for this email. Reissue it from Invitations.",
    );
  const [existingUsers, teamRecords] = await Promise.all([
    db.collection(gdgPaths.users()).limit(500).get(),
    db.collection("platforms/gdg/teamMembers").limit(500).get(),
  ]);
  if (
    hasDuplicateMemberEmail(
      email,
      existingUsers.docs
        .filter((doc) => doc.id !== authUser?.uid)
        .map((doc) => String(doc.data().email ?? "")),
    )
  )
    throw new Error("A GDG member record already uses this email.");

  const duplicateTeamEmail = teamRecords.docs.some(
    (doc) =>
      doc.id !== memberId &&
      normalizeEmail(String(doc.data().email ?? "")) === email,
  );
  if (duplicateTeamEmail)
    throw new Error("Another GDG team record already uses this email.");
  if (member.uid)
    throw new Error("This team member is already linked to a GDG account.");
  if (authUser) {
    const linkedTeam = await db
      .collection("platforms/gdg/teamMembers")
      .where("uid", "==", authUser.uid)
      .limit(1)
      .get();
    if (!linkedTeam.empty)
      throw new Error(
        "This Firebase account is already linked to a GDG team member.",
      );
  }

  await memberRef.set(
    { email, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
  try {
    const invitation = await firestoreInvitationStore.create({
      memberId,
      email,
      name,
      title,
      department,
      role: invitationRole,
      actorUid: actor.uid,
    });
    await logInvitationActivity({
      action: "invitation_created",
      actorUid: actor.uid,
      targetId: memberId,
      email,
      success: true,
      description: "Invitation created for an existing public GDG team member.",
    });
    revalidatePath("/admin/invitations");
    revalidatePath("/admin/members/team");
    return {
      success: true as const,
      invitationId: invitation.id,
      delivery: invitation.delivery,
    };
  } catch (error) {
    await logInvitationActivity({
      action: "invitation_failed",
      actorUid: actor.uid,
      targetId: memberId,
      email,
      success: false,
      description: "Invitation could not be created.",
    });
    throw error;
  }
}
export async function reissueInvitationAction(id: string) {
  const actor = await requireSuperadmin();
  if (
    !(await applyInvitationRateLimit(
      "admin-reissue",
      actor.uid,
      10,
      60 * 60 * 1000,
    ))
  )
    throw new Error("Too many invitation changes. Try again later.");
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(id))
    throw new Error("Invitation not found.");
  const result = await firestoreInvitationStore.rotate(id, actor.uid);
  revalidatePath("/admin/invitations");
  return { success: true, invitationId: result.id, delivery: result.delivery };
}

export async function revokeInvitationAction(id: string) {
  const actor = await requireSuperadmin();
  if (
    !(await applyInvitationRateLimit(
      "admin-revoke",
      actor.uid,
      30,
      60 * 60 * 1000,
    ))
  )
    throw new Error("Too many invitation changes. Try again later.");
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(id))
    throw new Error("Invitation not found.");
  await firestoreInvitationStore.revoke(id, actor.uid);
  revalidatePath("/admin/invitations");
  return { success: true };
}
