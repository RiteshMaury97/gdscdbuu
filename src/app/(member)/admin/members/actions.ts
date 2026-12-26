"use server";
import { FieldValue } from "firebase-admin/firestore";
import { clientEnv, serverEnv } from "@/lib/env";
import { getAuth } from "firebase-admin/auth";
import { isSuperadmin } from "@/lib/admin-access";
import { getAdminFirestore, requireRole } from "@/lib/auth/server";
import { revalidatePath } from "next/cache";
import {
  slugifyTeamName,
  teamColors,
  teamLabelPositions,
  type TeamColor,
  type TeamLabelPosition,
} from "@/lib/team";
import { getMasterData } from "@/lib/master-data.server";

async function staff() {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) throw new Error("Admin or lead access is required.");
  return actor;
}
function db() {
  return getAdminFirestore();
}
async function record(
  action: string,
  actor: { uid: string },
  targetUid: string,
  before: unknown,
  after: unknown,
) {
  await db().collection("platforms/gdg/auditLog").add({
    action,
    actorUid: actor.uid,
    targetUid,
    before,
    after,
    createdAt: FieldValue.serverTimestamp(),
  });
}
export async function updateMemberRole(uid: string, nextRole: string) {
  const actor = await staff();
  if (isSuperadmin(uid))
    throw new Error("The configured superadmin role cannot be changed.");
  if (uid === actor.uid) throw new Error("You cannot change your own role.");
  if (!(["member", "core", "lead", "admin"] as string[]).includes(nextRole))
    throw new Error("Choose a valid role.");
  const adminActor = actor.role === "admin";
  if (!adminActor && (nextRole === "lead" || nextRole === "admin"))
    throw new Error("Only an admin can grant or remove lead/admin roles.");
  const ref = db().collection("platforms/gdg/users").doc(uid);
  const accessRef = db().collection("platforms/gdg/userAccess").doc(uid);
  const before = await ref.get();
  const accessBefore = await accessRef.get();
  if (!before.exists) throw new Error("Member not found.");
  const oldRole = String(
    accessBefore.data()?.organizations?.gdg?.role ??
      before.data()?.role ??
      "member",
  );
  if (!adminActor && ["admin", "lead"].includes(oldRole))
    throw new Error("Only an admin can change a lead or admin role.");
  if (oldRole === "admin" && nextRole !== "admin") {
    const admins = await db()
      .collection("platforms/gdg/userAccess")
      .where("organizations.gdg.role", "==", "admin")
      .get();
    if (
      admins.docs.filter(
        (doc) => doc.data().organizations?.gdg?.status !== "suspended",
      ).length <= 1
    )
      throw new Error("You cannot remove the last active admin.");
  }
  await accessRef.set(
    {
      organizations: { gdg: { role: nextRole } },
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  await record(
    "role_changed",
    actor,
    uid,
    { role: oldRole },
    { role: nextRole },
  );
  // requireUser reads the latest Firestore role on every member request, so the new role applies immediately.
  return { role: nextRole };
}
export async function updateMemberStatus(
  uid: string,
  status: "active" | "suspended",
  reason = "",
) {
  const actor = await staff();
  if (isSuperadmin(uid))
    throw new Error("The configured superadmin account cannot be suspended.");
  if (uid === actor.uid && status === "suspended")
    throw new Error("You cannot suspend your own account.");
  const auth = getAuth();
  const ref = db().collection("platforms/gdg/users").doc(uid);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error("Member not found.");
  const accessRef = db().collection("platforms/gdg/userAccess").doc(uid);
  const access = await accessRef.get();
  const oldStatus = String(
    access.data()?.organizations?.gdg?.status ??
      snapshot.data()?.status ??
      "active",
  );
  const role = String(
    access.data()?.organizations?.gdg?.role ??
      snapshot.data()?.role ??
      "member",
  );
  if (actor.role !== "admin" && ["admin", "lead"].includes(role))
    throw new Error("Only an admin can change a lead or admin account status.");
  if (status === "suspended" && role === "admin") {
    const admins = await db()
      .collection("platforms/gdg/userAccess")
      .where("organizations.gdg.role", "==", "admin")
      .get();
    if (
      admins.docs.filter(
        (doc) => doc.data().organizations?.gdg?.status !== "suspended",
      ).length <= 1
    )
      throw new Error("You cannot suspend the last active admin.");
  }
  await auth.updateUser(uid, { disabled: status === "suspended" });
  const batch = db().batch();
  batch.set(
    accessRef,
    {
      status: status === "suspended" ? "suspended" : "active",
      organizations: { gdg: { status } },
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  batch.update(ref, {
    status,
    ...(status === "suspended"
      ? {
          suspendedReason: reason.slice(0, 300),
          suspendedAt: FieldValue.serverTimestamp(),
          suspendedBy: actor.uid,
        }
      : {
          suspendedReason: FieldValue.delete(),
          suspendedAt: FieldValue.delete(),
          suspendedBy: FieldValue.delete(),
        }),
    updatedAt: FieldValue.serverTimestamp(),
  });
  batch.set(
    db().collection("platforms/gdg/users").doc(uid),
    {
      status: status === "suspended" ? "suspended" : "active",
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  await batch.commit();
  await record(
    status === "suspended" ? "member_suspended" : "member_reactivated",
    actor,
    uid,
    { status: oldStatus },
    { status, reason: reason.slice(0, 300) },
  );
  return { status };
}
export async function addMemberNote(uid: string, text: string) {
  const actor = await staff();
  const clean = text.trim();
  if (!clean || clean.length > 2000)
    throw new Error("Notes must contain 1–2,000 characters.");
  const ref = db().collection("platforms/gdg/users").doc(uid);
  await ref.collection("adminNotes").add({
    text: clean,
    authorUid: actor.uid,
    authorName: actor.name,
    createdAt: FieldValue.serverTimestamp(),
  });
  await record("note_added", actor, uid, null, { length: clean.length });
}

export async function deleteMember(uid: string, typedEmail: string) {
  const actor = await staff();
  if (isSuperadmin(uid))
    throw new Error("The configured superadmin account cannot be deleted.");
  if (uid === actor.uid) throw new Error("You cannot delete your own account.");
  const ref = db().collection("platforms/gdg/users").doc(uid);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error("Member not found.");
  const member = snapshot.data()!;
  const accessSnapshot = await db()
    .collection("platforms/gdg/userAccess")
    .doc(uid)
    .get();
  const memberRole = String(
    accessSnapshot.data()?.organizations?.gdg?.role ?? member.role ?? "member",
  );
  if (actor.role !== "admin" && ["lead", "admin"].includes(memberRole))
    throw new Error("Only an admin can delete a lead or admin account.");
  if (
    typedEmail.trim().toLowerCase() !== String(member.email ?? "").toLowerCase()
  )
    throw new Error("The email does not match this member.");
  if (memberRole === "admin") {
    const admins = await db()
      .collection("platforms/gdg/userAccess")
      .where("organizations.gdg.role", "==", "admin")
      .get();
    if (
      admins.docs.filter(
        (doc) => doc.data().organizations?.gdg?.status !== "suspended",
      ).length <= 1
    )
      throw new Error("You cannot delete the last active admin.");
  }
  const imageKitPrivateKey = serverEnv("IMAGEKIT_PRIVATE_KEY");
  if (
    (member.photo as { fileId?: string } | undefined)?.fileId &&
    imageKitPrivateKey
  ) {
    await fetch(
      `https://api.imagekit.io/v1/files/${encodeURIComponent(String((member.photo as { fileId: string }).fileId))}`,
      {
        method: "DELETE",
        headers: {
          authorization: `Basic ${Buffer.from(`${imageKitPrivateKey}:`).toString("base64")}`,
        },
      },
    );
  }
  const linked = await db()
    .collection("platforms/gdg/subscribers")
    .where("uid", "==", uid)
    .get();
  for (const subscriber of linked.docs)
    await subscriber.ref.update({
      status: "unsubscribed",
      uid: FieldValue.delete(),
      unsubscribedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  await record(
    "member_deleted",
    actor,
    uid,
    { email: member.email, role: memberRole },
    { deleted: true, certificatesRetained: true },
  );
  const notes = await ref.collection("adminNotes").get();
  const batch = db().batch();
  notes.docs.forEach((note) => batch.delete(note.ref));
  batch.delete(ref);
  batch.set(
    db().collection("platforms/gdg/userAccess").doc(uid),
    {
      organizations: { gdg: FieldValue.delete() },
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  await batch.commit();
  revalidatePath("/admin/members");
}

type TeamSaveInput = {
  id?: string;
  uid?: string;
  name: string;
  titleRole: string;
  group: string;
  bio: string;
  photo?: {
    url: string;
    fileId: string;
    filePath: string;
    width: number;
    height: number;
    name: string;
    backgroundRemoved?: boolean;
  };
  links: Record<string, string>;
  batch: string;
  session: string;
  order: number;
  visible: boolean;
  slug: string;
  color: TeamColor;
  labelPosition: TeamLabelPosition;
  photoFocus: { x: number; y: number };
  photoScale?: number;
  photoOffsetY?: number;
  skills: string[];
  memberSince: string;
  email: string;
  showEmail: boolean;
};

function validateTeamPhoto(photo: NonNullable<TeamSaveInput["photo"]>) {
  const endpoint = clientEnv.imageKitUrlEndpoint.replace(/\/$/, "");
  let photoUrl: URL;
  try {
    photoUrl = new URL(photo.url);
  } catch {
    throw new Error("ImageKit returned an invalid photo URL.");
  }
  if (
    !endpoint ||
    !photo.url.startsWith(`${endpoint}/`) ||
    !photo.filePath.startsWith("/gdg-dbuu/team/") ||
    !/^[\w-]+$/.test(photo.fileId) ||
    !photo.name ||
    typeof photo.backgroundRemoved !== "boolean" ||
    photoUrl.protocol !== "https:"
  )
    throw new Error("The uploaded photo is not a valid GDG team ImageKit file.");
}

export async function checkTeamSlug(slug: string, id?: string) {
  await staff();
  const clean = slugifyTeamName(slug);
  if (!clean) return { available: false };
  const firestore = db();
  const [matches, reservation] = await Promise.all([
    firestore
      .collection("platforms/gdg/teamMembers")
      .where("slug", "==", clean)
      .limit(2)
      .get(),
    firestore.collection("platforms/gdg/teamSlugIndex").doc(clean).get(),
  ]);
  const reservedBy = reservation.data()?.teamMemberId;
  return {
    available:
      matches.docs.every((doc) => doc.id === id) &&
      (!reservedBy || reservedBy === id),
  };
}
export async function saveTeamEntry(input: TeamSaveInput) {
  const actor = await staff();
  if (input.photo) validateTeamPhoto(input.photo);
  const name = input.name.trim().slice(0, 80);
  const titleRole = input.titleRole.trim().slice(0, 80);
  const bio = input.bio.trim().slice(0, 160);
  const session = input.session.trim().slice(0, 40);
  const [groups, sessions] = await Promise.all([
    getMasterData("team-groups"),
    getMasterData("team-sessions"),
  ]);
  if (!name || !titleRole)
    return {
      success: false as const,
      error: "Enter both a profile name and team title before saving.",
    };
  if (!session)
    return {
      success: false as const,
      error: "Enter the academic session for this team entry.",
    };
  const previous = input.id
    ? (
        await db().collection("platforms/gdg/teamMembers").doc(input.id).get()
      ).data()
    : undefined;
  const beforeGroup = String(previous?.group ?? "");
  const beforeSession = String(previous?.session ?? "");
  if (
    !groups.some((item) => item.value === input.group) &&
    beforeGroup !== input.group
  )
    return {
      success: false as const,
      error: "Choose a team group from master data.",
    };
  if (
    !sessions.some((item) => item.value === session) &&
    beforeSession !== session
  )
    return {
      success: false as const,
      error: "Choose a team session from master data.",
    };
  const baseSlug = slugifyTeamName(input.slug || name);
  if (!baseSlug)
    return { success: false as const, error: "Enter a valid profile name." };
  if (
    !(
      teamColors.includes(input.color as (typeof teamColors)[number]) ||
      /^#[\da-f]{6}$/i.test(input.color)
    ) ||
    !teamLabelPositions.includes(input.labelPosition)
  )
    return {
      success: false as const,
      error: "Choose a valid card color and label position.",
    };
  const ref = input.id
    ? db().collection("platforms/gdg/teamMembers").doc(input.id)
    : db().collection("platforms/gdg/teamMembers").doc();
  const before = input.id ? await ref.get() : null;
  const oldSlug = String(before?.data()?.slug ?? "");
  const firestore = db();
  let slug = "";
  for (let suffix = 1; suffix <= 10000; suffix += 1) {
    const candidate =
      suffix === 1 ? baseSlug : `${baseSlug.slice(0, 64)}-${suffix}`;
    const matches = await firestore
      .collection("platforms/gdg/teamMembers")
      .where("slug", "==", candidate)
      .limit(2)
      .get();
    if (matches.docs.some((doc) => doc.id !== ref.id)) continue;

    const indexRef = firestore
      .collection("platforms/gdg/teamSlugIndex")
      .doc(candidate);
    const reserved = await firestore.runTransaction(async (transaction) => {
      const reservation = await transaction.get(indexRef);
      const ownerId = reservation.data()?.teamMemberId;
      if (reservation.exists && ownerId !== ref.id) return false;
      transaction.set(indexRef, {
        teamMemberId: ref.id,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return true;
    });
    if (reserved) {
      slug = candidate;
      break;
    }
  }
  if (!slug)
    return {
      success: false as const,
      error: "Could not generate an available profile URL.",
    };
  await ref.set(
    {
      ...(input.uid ? { uid: input.uid } : {}),
      name,
      titleRole,
      group: input.group,
      bio,
      slug,
      color: input.color,
      labelPosition: input.labelPosition,
      photoFocus: {
        x: Math.max(0, Math.min(100, Math.round(input.photoFocus?.x ?? 50))),
        y: Math.max(0, Math.min(100, Math.round(input.photoFocus?.y ?? 50))),
      },
      photoScale: Math.max(100, Math.min(170, Math.round(input.photoScale ?? 120))),
      photoOffsetY: Math.max(
        -80,
        Math.min(80, Math.round(input.photoOffsetY ?? 0)),
      ),
      skills: input.skills
        .map((skill) => skill.trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 12),
      memberSince: input.memberSince.trim().slice(0, 40),
      email: input.email.trim().slice(0, 254),
      showEmail: input.showEmail === true,
      ...(input.id || input.photo
        ? { photo: input.photo ?? FieldValue.delete() }
        : {}),
      links: Object.fromEntries(
        Object.entries(input.links)
          .filter(([, v]) => v && /^https?:\/\//.test(v))
          .slice(0, 5),
      ),
      batch: input.batch.slice(0, 40),
      session,
      order: Math.max(0, Math.floor(input.order)),
      visible: input.visible,
      ...(input.id ? {} : { createdAt: FieldValue.serverTimestamp() }),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  if (oldSlug && oldSlug !== slug) {
    const oldIndex = firestore
      .collection("platforms/gdg/teamSlugIndex")
      .doc(oldSlug);
    await firestore.runTransaction(async (transaction) => {
      const reservation = await transaction.get(oldIndex);
      if (reservation.data()?.teamMemberId === ref.id)
        transaction.delete(oldIndex);
    });
  }
  await record(
    input.id ? "team_entry_updated" : "team_entry_created",
    actor,
    input.uid ?? ref.id,
    null,
    { id: ref.id, visible: input.visible, group: input.group },
  );
  revalidatePath("/team");
  if (oldSlug) revalidatePath(`/team/${oldSlug}`);
  revalidatePath(`/team/${slug}`);
  revalidatePath("/admin/members/team");
  return { success: true as const, slug };
}

export async function saveTeamPhoto(
  id: string,
  photo: NonNullable<TeamSaveInput["photo"]>,
) {
  const actor = await staff();
  validateTeamPhoto(photo);

  const ref = db().collection("teamMembers").doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error("Team entry not found. Save it first.");
  await ref.update({ photo, updatedAt: FieldValue.serverTimestamp() });
  await record(
    "team_photo_updated",
    actor,
    String(snapshot.data()?.uid ?? id),
    { hasPhoto: Boolean(snapshot.data()?.photo) },
    { hasPhoto: true, fileId: photo.fileId },
  );
  revalidatePath("/team");
  revalidatePath("/admin/members/team");
  return { success: true as const };
}

export async function removeTeamPhoto(id: string) {
  const actor = await staff();
  const ref = db().collection("teamMembers").doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error("Team entry not found.");

  const currentPhoto = snapshot.data()?.photo as
    | { fileId?: unknown; filePath?: unknown }
    | undefined;
  const fileId =
    typeof currentPhoto?.fileId === "string" &&
    /^[\w-]+$/.test(currentPhoto.fileId) &&
    typeof currentPhoto.filePath === "string" &&
    currentPhoto.filePath.startsWith("/gdg-dbuu/team/")
      ? currentPhoto.fileId
      : null;

  await ref.update({ photo: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() });
  await record(
    "team_photo_removed",
    actor,
    String(snapshot.data()?.uid ?? id),
    { hasPhoto: Boolean(currentPhoto), fileId },
    { hasPhoto: false },
  );
  revalidatePath("/team");
  revalidatePath("/admin/members/team");
  return { fileId };
}

export async function deleteTeamEntry(id: string) {
  const actor = await staff();
  const ref = db().collection("platforms/gdg/teamMembers").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return;
  const slug = String(snap.data()?.slug ?? "");
  await ref.delete();
  if (slug) {
    const indexRef = db().collection("platforms/gdg/teamSlugIndex").doc(slug);
    await db().runTransaction(async (transaction) => {
      const reservation = await transaction.get(indexRef);
      if (reservation.data()?.teamMemberId === id) transaction.delete(indexRef);
    });
    revalidatePath(`/team/${slug}`);
  }
  await record(
    "team_entry_deleted",
    actor,
    String(snap.data()?.uid ?? id),
    { id },
    null,
  );
  revalidatePath("/team");
  revalidatePath("/admin/members/team");
}
export async function reorderTeamEntries(ids: string[]) {
  const actor = await staff();
  const batch = db().batch();
  ids.slice(0, 100).forEach((id, index) =>
    batch.update(db().collection("platforms/gdg/teamMembers").doc(id), {
      order: index,
      updatedAt: FieldValue.serverTimestamp(),
    }),
  );
  await batch.commit();
  await record("team_reordered", actor, "team", null, { count: ids.length });
  revalidatePath("/team");
}
