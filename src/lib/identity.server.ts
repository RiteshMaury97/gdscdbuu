import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import { globalActivityPath, globalIdentityPath } from "@/lib/firestore-paths";
import type { PlatformId } from "@/lib/firestore-paths";
import {
  buildCentralActivityRecord,
  type CentralActivityValue,
} from "@/lib/activity-record";

export type ActivityType =
  | "LOGIN"
  | "LOGOUT"
  | "PROFILE_UPDATED"
  | "LINKEDIN_PROFILE_LINK_UPDATED"
  | "PROFILE_VISIBILITY_UPDATED"
  | "MEMBER_ROLE_UPDATED"
  | "MEMBER_SUSPENDED"
  | "MEMBER_REACTIVATED"
  | "MEMBER_NOTE_ADDED"
  | "TEAM_MEMBER_CREATED"
  | "TEAM_MEMBER_UPDATED"
  | "INVITATION_CREATED"
  | "INVITATION_SENT"
  | "INVITATION_FAILED"
  | "INVITATION_RESENT"
  | "INVITATION_REISSUED"
  | "INVITATION_REVOKED"
  | "INVITATION_EXPIRED"
  | "INVITATION_ACCEPTED"
  | "ACCOUNT_ACTIVATED"
  | "PROFILE_COMPLETED"
  | "OFFER_TEMPLATE_CREATED"
  | "OFFER_TEMPLATE_DRAFT_SAVED"
  | "OFFER_TEMPLATE_PUBLISHED"
  | "OFFER_TEMPLATE_ARCHIVED"
  | "OFFER_LETTER_ISSUED"
  | "OFFER_LETTER_REPLACED"
  | "OFFER_LETTER_ACCEPTED"
  | "LEGAL_DOCUMENT_DRAFT_CREATED"
  | "LEGAL_DOCUMENT_DRAFT_SAVED"
  | "LEGAL_DOCUMENT_PUBLISHED"
  | "LEGAL_DOCUMENT_ARCHIVED"
  | "DOCUMENT_ACCEPTED"
  | "DOCUMENT_CONSENT_COMPLETED"
  | "TASK_CREATED"
  | "TASK_UPDATED"
  | "TASK_PRIORITY_CHANGED"
  | "TASK_DEADLINE_CHANGED"
  | "TASK_ASSIGNED"
  | "TASK_REASSIGNED"
  | "TASK_ACCEPTED"
  | "TASK_PROGRESS_UPDATED"
  | "TASK_SUBMITTED"
  | "TASK_APPROVED"
  | "TASK_REVISION_REQUESTED"
  | "TASK_CANCELLED"
  | "TASK_COMMENT_ADDED"
  | "TASK_CLARIFICATION_REQUESTED"
  | "PERSONAL_TODO_CREATED"
  | "PERSONAL_TODO_UPDATED"
  | "PERSONAL_TODO_COMPLETED"
  | "PERSONAL_TODO_ARCHIVED"
  | "PERSONAL_TODO_DELETED"
  | "SSO_AUTHORIZATION_REQUEST"
  | "SSO_AUTH_CODE_ISSUED"
  | "SSO_AUTH_CODE_EXCHANGED"
  | "SSO_SESSION_CREATED"
  | "SSO_SESSION_REVOKED"
  | "SSO_GLOBAL_LOGOUT"
  | "SSO_AUTH_FAILED"
  | "SSO_INVALID_REDIRECT"
  | "SSO_CLIENT_CREATED"
  | "SSO_CLIENT_UPDATED"
  | "SSO_CLIENT_SECRET_ROTATED"
  | "SSO_RATE_LIMITED";

export type ActivityInput = Omit<CentralActivityValue, "type"> & {
  type: ActivityType;
};

export async function syncGlobalIdentity(input: {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  emailVerified: boolean;
  platform?: PlatformId;
}) {
  const db = getAdminFirestore();
  const ref = db.doc(globalIdentityPath(input.uid));
  const sourceRef = db.doc(`memberSources/${input.uid}`);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const source = await transaction.get(sourceRef);
    const previousCreatedAt = snapshot.data()?.createdAt;
    const createdAt = previousCreatedAt ?? FieldValue.serverTimestamp();
    transaction.set(
      ref,
      {
        uid: input.uid,
        email: input.email,
        displayName: input.displayName,
        photoURL: input.photoURL,
        emailVerified: input.emailVerified,
        createdAt,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    if (source.exists) {
      if (input.platform) {
        transaction.set(
          sourceRef,
          {
            platforms: FieldValue.arrayUnion(input.platform),
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      }
      return;
    }
    transaction.create(sourceRef, {
      firstPlatform:
        !snapshot.exists && input.platform ? input.platform : "Unknown",
      firstRegisteredAt: createdAt,
      firstPlatformPending: !snapshot.exists && !input.platform,
      platforms: input.platform ? [input.platform] : [],
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

export async function recordCentralActivity(input: ActivityInput) {
  const collection = getAdminFirestore().collection(globalActivityPath());
  const ref = collection.doc();
  await ref.create(
    buildCentralActivityRecord(
      input,
      ref.id,
      FieldValue.serverTimestamp(),
      crypto.randomUUID(),
    ),
  );
  return ref.id;
}
