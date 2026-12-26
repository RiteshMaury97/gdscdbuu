import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import {
  globalActivityPath,
  globalIdentityPath,
  type PlatformId,
} from "@/lib/firestore-paths";

export type ActivityType =
  | "LOGIN"
  | "LOGOUT"
  | "PROFILE_UPDATED"
  | "MEMBER_ROLE_UPDATED"
  | "MEMBER_SUSPENDED"
  | "MEMBER_REACTIVATED"
  | "MEMBER_NOTE_ADDED";

export type ActivityInput = {
  uid: string;
  memberName?: string;
  memberEmail?: string;
  platform: PlatformId;
  website: string;
  type: ActivityType;
  description: string;
  targetType?: string;
  targetId?: string;
  correlationId?: string;
  success: boolean;
};

export async function syncGlobalIdentity(input: {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  emailVerified: boolean;
}) {
  const db = getAdminFirestore();
  const ref = db.doc(globalIdentityPath(input.uid));
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const previousCreatedAt = snapshot.data()?.createdAt;
    transaction.set(
      ref,
      {
        uid: input.uid,
        email: input.email,
        displayName: input.displayName,
        photoURL: input.photoURL,
        emailVerified: input.emailVerified,
        createdAt: previousCreatedAt ?? FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  });
}

export async function recordCentralActivity(input: ActivityInput) {
  const collection = getAdminFirestore().collection(globalActivityPath());
  const ref = collection.doc();
  await ref.create({
    eventId: ref.id,
    uid: input.uid,
    memberName: input.memberName ?? "",
    memberEmail: input.memberEmail ?? "",
    platform: input.platform,
    website: input.website,
    activityType: input.type,
    description: input.description,
    ...(input.targetType ? { targetType: input.targetType } : {}),
    ...(input.targetId ? { targetId: input.targetId } : {}),
    correlationId: input.correlationId ?? crypto.randomUUID(),
    success: input.success,
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}
