import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { clientEnv, requiredServerEnv, serverEnv } from "@/lib/env";
import { gdgPaths } from "@/lib/firestore-paths";
import { getAdminFirestore } from "@/lib/auth/server";
import { sendMail, MailSendError } from "@/lib/mail/send";
import {
  invitationCodeTemplate,
  invitationTemplate,
} from "@/lib/mail/templates";
import {
  recordCentralActivity,
  type ActivityType,
} from "@/lib/identity.server";
import {
  canReissueInvitation,
  canLinkInvitedIdentity,
  isInvitationCodeUsable,
  isInvitationUsable,
  normalizeEmail,
  sendWithDeliveryStatus,
  validExpiryHours,
  type InvitationRole,
} from "@/lib/invitation-policy";

export { normalizeEmail } from "@/lib/invitation-policy";
export type { InvitationRole } from "@/lib/invitation-policy";

export type PlatformId = "gdg" | "awsSbgl";
export type AccountState = "pending" | "activated";
export type OnboardingState =
  | "invited"
  | "expired"
  | "activated"
  | "profile-incomplete"
  | "active"
  | "suspended";
export type InvitationState =
  | "pending"
  | "sent"
  | "failed"
  | "revoked"
  | "redeemed"
  | "expired"
  | "superseded";
export type MailDeliveryState = "pending" | "sent" | "failed";

export const DEFAULT_INVITATION_TTL_HOURS = 48;
const invitationCollection = () =>
  getAdminFirestore().collection(gdgPaths.invitations());

export function hashInvitationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
function hashInvitationCode(invitationId: string, code: string) {
  return createHmac("sha256", requiredServerEnv("FIREBASE_ADMIN_PRIVATE_KEY"))
    .update(`${invitationId}:${code}`)
    .digest("hex");
}
function hashKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export async function hasActiveInvitation(email: string) {
  const ref = getAdminFirestore()
    .collection(gdgPaths.collection("invitationEmailIndex"))
    .doc(hashKey(normalizeEmail(email)));
  return (await ref.get()).exists;
}
function newToken() {
  return randomBytes(32).toString("base64url");
}
function ttlHours(value?: number) {
  const hours = validExpiryHours(value);
  if (hours === null)
    throw new Error("Invitation expiry must be between 1 and 168 hours.");
  return hours;
}
function siteOrigin() {
  const value = clientEnv.siteUrl;
  const url = new URL(value);
  if (url.protocol !== "https:" && url.hostname !== "localhost")
    throw new Error("The configured site URL must use HTTPS.");
  return url.origin;
}
function safeFailure(error: unknown) {
  if (error instanceof MailSendError) return error.kind;
  return "unknown";
}

export async function logInvitationActivity(input: {
  action: string;
  actorUid: string;
  targetId: string;
  email?: string;
  actorName?: string;
  success: boolean;
  correlationId?: string;
  description: string;
}) {
  const hostname = (() => {
    try {
      return new URL(clientEnv.siteUrl).hostname;
    } catch {
      return "unknown";
    }
  })();
  const type = input.action.toUpperCase() as ActivityType;
  await recordCentralActivity({
    uid: input.actorUid,
    memberName:
      input.actorName ??
      (input.actorUid === "system" ? "System" : "GDG administrator"),
    memberEmail: input.email ?? "",
    platform: "gdg",
    website: hostname,
    type,
    description: input.description,
    targetType: input.action.startsWith("team_member")
      ? "team_member"
      : input.action === "profile_completed" ||
          input.action === "profile_updated"
        ? "member"
        : "invitation",
    targetId: input.targetId,
    success: input.success,
    correlationId: input.correlationId ?? randomUUID(),
  });
}

export async function createInvitation(input: {
  memberId: string;
  email: string;
  name: string;
  title: string;
  department: string;
  actorUid: string;
  role: InvitationRole;
  expiresInHours?: number;
}) {
  const email = normalizeEmail(input.email);
  const hours = ttlHours(input.expiresInHours);
  const token = newToken();
  const tokenHash = hashInvitationToken(token);
  const expiresAt = Timestamp.fromMillis(Date.now() + hours * 60 * 60 * 1000);
  const db = getAdminFirestore();
  const ref = invitationCollection().doc();
  const emailIndex = db
    .collection(gdgPaths.collection("invitationEmailIndex"))
    .doc(hashKey(email));
  await db.runTransaction(async (tx) => {
    const index = await tx.get(emailIndex);
    if (index.exists && index.data()?.activeInvitationId)
      throw new Error("An active invitation already exists for this email.");
    tx.create(ref, {
      tokenHash,
      memberId: input.memberId,
      name: input.name,
      normalizedEmail: email,
      platform: "gdg" satisfies PlatformId,
      role: input.role,
      title: input.title,
      department: input.department,
      createdAt: FieldValue.serverTimestamp(),
      expiresAt,
      status: "pending" satisfies InvitationState,
      actorUid: input.actorUid,
      redeemedUid: null,
      redeemedAt: null,
      delivery: {
        status: "pending" satisfies MailDeliveryState,
        failureKind: null,
        attempts: 0,
      },
    });
    tx.set(emailIndex, {
      activeInvitationId: ref.id,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  await logInvitationActivity({
    action: "invitation_created",
    actorUid: input.actorUid,
    targetId: ref.id,
    email,
    success: true,
    description: "Private GDG invitation record created.",
  });
  const delivery = await deliverInvitation({
    id: ref.id,
    token,
    name: input.name,
    email,
    title: input.title,
    expiresAt,
    actorUid: input.actorUid,
  });
  return { id: ref.id, delivery };
}

async function deliverInvitation(input: {
  id: string;
  token: string;
  name: string;
  email: string;
  title: string;
  expiresAt: Timestamp;
  actorUid: string;
}) {
  const url = new URL("/invite/accept", `${siteOrigin()}/`);
  url.searchParams.set("token", input.token);
  const expiresLabel = input.expiresAt.toDate().toUTCString();
  const template = invitationTemplate(
    input.name,
    input.title,
    url.toString(),
    expiresLabel,
    serverEnv("MAIL_REPLY_TO") ?? "",
  );
  const delivery = await sendWithDeliveryStatus({
    send: () =>
      sendMail({
        to: input.email,
        subject: "Your GDG on Campus DBUU invitation",
        ...template,
      }),
    save: (status, failureKind) => markDelivery(input.id, status, failureKind),
    classify: safeFailure,
  });
  await logInvitationActivity({
    action:
      delivery.status === "sent" ? "invitation_sent" : "invitation_failed",
    actorUid: input.actorUid,
    targetId: input.id,
    email: input.email,
    success: delivery.status === "sent",
    description:
      delivery.status === "sent"
        ? "Invitation email delivered."
        : "Invitation email delivery failed.",
  });
  return delivery.status;
}

async function markDelivery(
  id: string,
  status: MailDeliveryState,
  failureKind: string | null,
) {
  const ref = invitationCollection().doc(id);
  await ref.set(
    {
      status: status === "sent" ? "sent" : "failed",
      delivery: {
        status,
        failureKind,
        attempts: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      },
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
}

export async function reissueInvitation(id: string, actorUid: string) {
  const db = getAdminFirestore();
  const ref = invitationCollection().doc(id);
  const old = await ref.get();
  if (!old.exists) throw new Error("Invitation not found.");
  const data = old.data()!;
  if (!canReissueInvitation(String(data.status)))
    throw new Error("This invitation cannot be reissued.");
  const memberRef = db
    .collection("platforms/gdg/teamMembers")
    .doc(String(data.memberId));
  const member = await memberRef.get();
  if (!member.exists)
    throw new Error("The linked team member could not be found.");
  const token = newToken();
  const nextRef = invitationCollection().doc();
  const expiresAt = Timestamp.fromMillis(
    Date.now() + DEFAULT_INVITATION_TTL_HOURS * 60 * 60 * 1000,
  );
  const indexRef = db
    .collection(gdgPaths.collection("invitationEmailIndex"))
    .doc(hashKey(String(data.normalizedEmail)));
  await db.runTransaction(async (tx) => {
    const [current, index] = await Promise.all([tx.get(ref), tx.get(indexRef)]);
    if (
      !current.exists ||
      !canReissueInvitation(String(current.data()?.status)) ||
      index.data()?.activeInvitationId !== id
    )
      throw new Error("This invitation can no longer be reissued.");
    tx.update(ref, {
      status: "superseded",
      supersededAt: FieldValue.serverTimestamp(),
      supersededBy: nextRef.id,
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.create(nextRef, {
      tokenHash: hashInvitationToken(token),
      memberId: data.memberId,
      normalizedEmail: data.normalizedEmail,
      platform: "gdg",
      role: data.role ?? "member",
      title: data.title ?? member.data()?.titleRole ?? "Member",
      department: data.department ?? "",
      createdAt: FieldValue.serverTimestamp(),
      expiresAt,
      status: "pending",
      actorUid,
      redeemedUid: null,
      redeemedAt: null,
      delivery: { status: "pending", failureKind: null, attempts: 0 },
    });
    tx.set(indexRef, {
      activeInvitationId: nextRef.id,
      previousInvitationId: index.data()?.activeInvitationId ?? id,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  const delivery = await deliverInvitation({
    id: nextRef.id,
    token,
    name: String(member.data()?.name ?? "there"),
    email: String(data.normalizedEmail),
    title: String(data.title ?? "Member"),
    expiresAt,
    actorUid,
  });
  await logInvitationActivity({
    action: "invitation_reissued",
    actorUid,
    targetId: nextRef.id,
    email: String(data.normalizedEmail),
    success: true,
    description: `Invitation reissued for ${String(member.data()?.name ?? "member")}.`,
  });
  return { id: nextRef.id, delivery };
}

export async function revokeInvitation(id: string, actorUid: string) {
  const db = getAdminFirestore();
  const ref = invitationCollection().doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (
      !snap.exists ||
      ["redeemed", "revoked", "superseded"].includes(
        String(snap.data()?.status),
      )
    )
      throw new Error("This invitation cannot be revoked.");
    tx.update(ref, {
      status: "revoked",
      revokedAt: FieldValue.serverTimestamp(),
      revokedBy: actorUid,
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.delete(
      db
        .collection(gdgPaths.collection("invitationEmailIndex"))
        .doc(hashKey(String(snap.data()?.normalizedEmail ?? ""))),
    );
  });
  await logInvitationActivity({
    action: "invitation_revoked",
    actorUid,
    targetId: id,
    success: true,
    description: "Invitation revoked.",
  });
}

export async function validateInvitation(token: string) {
  if (typeof token !== "string" || token.length < 32 || token.length > 100)
    return { valid: false as const, state: "invalid" as const };
  const snapshot = await invitationCollection()
    .where("tokenHash", "==", hashInvitationToken(token))
    .limit(1)
    .get();
  const doc = snapshot.docs[0];
  if (!doc) return { valid: false as const, state: "invalid" as const };
  const data = doc.data();
  const status = String(data.status);
  const expiresAtMs =
    data.expiresAt instanceof Timestamp ? data.expiresAt.toMillis() : 0;
  if (status === "revoked")
    return { valid: false as const, state: "revoked" as const };
  if (status === "redeemed")
    return { valid: false as const, state: "redeemed" as const };
  if (status === "superseded")
    return { valid: false as const, state: "invalid" as const };
  if (expiresAtMs <= Date.now()) {
    if (status !== "expired") {
      await doc.ref.update({
        status: "expired",
        updatedAt: FieldValue.serverTimestamp(),
      });
      await logInvitationActivity({
        action: "invitation_expired",
        actorUid: "system",
        targetId: doc.id,
        email: String(data.normalizedEmail ?? ""),
        success: true,
        description: "Invitation expired.",
      });
    }
    return { valid: false as const, state: "expired" as const };
  }
  if (!isInvitationUsable(status, expiresAtMs))
    return { valid: false as const, state: "invalid" as const };
  const member = await getAdminFirestore()
    .collection("platforms/gdg/teamMembers")
    .doc(String(data.memberId))
    .get();
  if (!member.exists)
    return { valid: false as const, state: "invalid" as const };
  return {
    valid: true as const,
    state: "ready" as const,
    email: String(data.normalizedEmail),
    name: String(member.data()?.name ?? "Member"),
    title: String(data.title ?? "Member"),
    platform: String(data.platform),
  };
}

export class InvitationCodeCooldownError extends Error {
  constructor() {
    super("Wait before requesting another verification code.");
    this.name = "InvitationCodeCooldownError";
  }
}

export async function sendInvitationCode(token: string) {
  if (typeof token !== "string" || token.length < 32 || token.length > 100)
    throw new Error("Invitation is invalid or unavailable.");
  const snapshot = await invitationCollection()
    .where("tokenHash", "==", hashInvitationToken(token))
    .limit(1)
    .get();
  const doc = snapshot.docs[0];
  if (!doc) throw new Error("Invitation is invalid or unavailable.");

  const now = Date.now();
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const expiresAt = Timestamp.fromMillis(now + 10 * 60 * 1000);
  const db = getAdminFirestore();
  const result = await db.runTransaction(async (tx) => {
    const current = await tx.get(doc.ref);
    const data = current.data();
    if (
      !current.exists ||
      !data ||
      !(data.expiresAt instanceof Timestamp) ||
      !isInvitationUsable(String(data.status), data.expiresAt.toMillis())
    )
      return { ok: false as const, reason: "invalid" as const };
    const sentAt = Number(data.verification?.sentAt ?? 0);
    if (sentAt && now - sentAt < 60_000)
      return { ok: false as const, reason: "cooldown" as const };
    tx.update(doc.ref, {
      "verification.codeHash": hashInvitationCode(doc.id, code),
      "verification.codeExpiresAt": expiresAt,
      "verification.sentAt": now,
      "verification.attempts": 0,
      "verification.consumedAt": FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return {
      ok: true as const,
      email: String(data.normalizedEmail ?? ""),
      name: String(data.name ?? "there"),
    };
  });
  if (!result.ok) {
    if (result.reason === "cooldown") throw new InvitationCodeCooldownError();
    throw new Error("Invitation is invalid or unavailable.");
  }

  const template = invitationCodeTemplate(result.name, code);
  try {
    await sendMail({
      to: result.email,
      subject: "Your GDG on Campus DBUU verification code",
      ...template,
      replyTo: serverEnv("MAIL_REPLY_TO") ?? undefined,
    });
  } catch (error) {
    await logInvitationActivity({
      action: "invitation_code_failed",
      actorUid: "system",
      targetId: doc.id,
      email: result.email,
      success: false,
      description: "Invitation verification code delivery failed.",
    }).catch(() => undefined);
    throw error;
  }
  await logInvitationActivity({
    action: "invitation_code_sent",
    actorUid: "system",
    targetId: doc.id,
    email: result.email,
    success: true,
    description: "Invitation verification code delivered.",
  }).catch(() => undefined);
  return { expiresInSeconds: 600 };
}

export class InvitationCodeInvalidError extends Error {
  constructor() {
    super("The verification code is invalid or expired.");
    this.name = "InvitationCodeInvalidError";
  }
}

export async function redeemInvitation(
  token: string,
  uid: string,
  invitedEmail: string,
  code: string,
) {
  const email = normalizeEmail(invitedEmail);
  const tokenHash = hashInvitationToken(token);
  const db = getAdminFirestore();
  const match = await invitationCollection()
    .where("tokenHash", "==", tokenHash)
    .limit(1)
    .get();
  const found = match.docs[0];
  if (!found) throw new Error("Invitation is invalid or unavailable.");
  const ref = found.ref;
  const accessRef = db.doc(gdgPaths.access(uid));
  const userRef = db.doc(gdgPaths.user(uid));
  const memberRef = db
    .collection("platforms/gdg/teamMembers")
    .doc(String(found.data().memberId));
  const emailIndex = db
    .collection(gdgPaths.collection("invitationEmailIndex"))
    .doc(hashKey(email));
  const redemption = await db.runTransaction(async (tx) => {
    const invite = await tx.get(ref);
    const data = invite.data();
    if (!invite.exists || !data || data.platform !== "gdg")
      throw new Error("Invitation is invalid or unavailable.");
    if (
      data.status === "redeemed" &&
      data.redeemedUid === uid &&
      normalizeEmail(String(data.normalizedEmail ?? "")) === email
    )
      return "already-redeemed" as const;
    if (
      !(data.expiresAt instanceof Timestamp) ||
      !isInvitationUsable(String(data.status), data.expiresAt.toMillis()) ||
      !/^\d{6}$/.test(code)
    )
      throw new Error("Invitation is invalid or unavailable.");

    const verification = data.verification ?? {};
    const attemptsValue = Number(verification.attempts ?? 0);
    const attempts =
      Number.isInteger(attemptsValue) && attemptsValue >= 0
        ? attemptsValue
        : 5;
    const codeExpiresAt = verification.codeExpiresAt;
    const storedHash = String(verification.codeHash ?? "");
    const suppliedHash = hashInvitationCode(found.id, code);
    const storedBytes = Buffer.from(storedHash, "hex");
    const suppliedBytes = Buffer.from(suppliedHash, "hex");
    const codeMatches =
      storedBytes.length === suppliedBytes.length &&
      storedBytes.length > 0 &&
      timingSafeEqual(storedBytes, suppliedBytes);
    const codeIsLive =
      codeExpiresAt instanceof Timestamp &&
      isInvitationCodeUsable(
        codeExpiresAt.toMillis(),
        attempts,
        Boolean(verification.consumedAt),
      );
    if (attempts >= 5 || !codeIsLive || !codeMatches) {
      if (attempts < 5) {
        tx.update(ref, {
          "verification.attempts": attempts + 1,
          ...(!codeIsLive || attempts + 1 >= 5
            ? { "verification.codeHash": FieldValue.delete() }
            : {}),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      return "bad-code" as const;
    }

    const linkedMembers = await tx.get(
      db
        .collection("platforms/gdg/teamMembers")
        .where("uid", "==", uid)
        .limit(2),
    );
    const [member, user, access] = await Promise.all([
      tx.get(memberRef),
      tx.get(userRef),
      tx.get(accessRef),
    ]);
    if (!member.exists)
      throw new Error("Invitation is invalid or unavailable.");
    if (
      user.exists &&
      normalizeEmail(String(user.data()?.email ?? "")) !== email
    )
      throw new Error("Invitation is invalid or unavailable.");
    if (
      !canLinkInvitedIdentity({
        invitedEmail: String(data.normalizedEmail ?? ""),
        verifiedEmail: email,
        invitedMemberUid:
          typeof member.data()?.uid === "string"
            ? (member.data()?.uid as string)
            : undefined,
        authUid: uid,
        linkedUids: linkedMembers.docs
          .filter((doc) => doc.id !== String(data.memberId))
          .map((doc) => String(doc.data().uid ?? "")),
        suspended: [
          user.data()?.status,
          access.data()?.status,
          access.data()?.organizations?.gdg?.status,
        ].includes("suspended"),
      })
    )
      throw new Error("Invitation is invalid or unavailable.");

    tx.update(ref, {
      status: "redeemed",
      redeemedUid: uid,
      redeemedAt: FieldValue.serverTimestamp(),
      "verification.codeHash": FieldValue.delete(),
      "verification.consumedAt": FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(
      userRef,
      user.exists
        ? {
            onboardingStatus: "profile-incomplete",
            accountState: "activated",
            updatedAt: FieldValue.serverTimestamp(),
          }
        : {
            uid,
            displayName: String(member.data()?.name ?? "Member"),
            email,
            photoURL: "",
            phone: "",
            enrollmentNo: "",
            course: "",
            branch: "",
            year: 0,
            section: "",
            bio: "",
            skills: [],
            interests: [],
            github: "",
            linkedin: "",
            portfolio: "",
            role: "member",
            status: "active",
            onboardingStatus: "profile-incomplete",
            accountState: "activated",
            newsletter: false,
            eventsAttended: [],
            certificates: [],
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          },
      { merge: true },
    );
    const existingRole =
      access.data()?.organizations?.gdg?.role ??
      user.data()?.role ??
      data.role ??
      "member";
    tx.set(
      accessRef,
      {
        organizations: {
          gdg: { role: String(existingRole), status: "active" },
        },
        status: "active",
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    tx.update(memberRef, {
      uid,
      email,
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.delete(emailIndex);
    return "redeemed" as const;
  });
  if (redemption === "bad-code") throw new InvitationCodeInvalidError();

  // Email ownership was proven by the single-use code. If this Admin update
  // fails after the Firestore transaction, retrying the same UID is idempotent.
  await getAuth().updateUser(uid, { emailVerified: true });
  if (redemption === "already-redeemed") return;
  await logInvitationActivity({
    action: "invitation_accepted",
    actorUid: uid,
    actorName: "GDG member",
    targetId: found.id,
    email,
    success: true,
    description: "Invitation accepted and email verified by one-time code.",
  });
  await logInvitationActivity({
    action: "account_activated",
    actorUid: uid,
    actorName: "GDG member",
    targetId: uid,
    email,
    success: true,
    description: "Firebase account linked to the GDG member record.",
  });
}
export async function applyInvitationRateLimit(
  bucket: string,
  identity: string,
  max: number,
  windowMs: number,
) {
  const id = hashKey(`${bucket}:${identity}`);
  const ref = getAdminFirestore().doc(gdgPaths.invitationRateLimit(id));
  return getAdminFirestore().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const now = Date.now();
    const start = Number(snap.data()?.windowStart ?? 0);
    const count = start + windowMs > now ? Number(snap.data()?.count ?? 0) : 0;
    if (count >= max) return false;
    tx.set(ref, {
      windowStart: count ? start : now,
      count: count + 1,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
}

export async function findAuthUserByEmail(email: string) {
  try {
    return await getAuth().getUserByEmail(normalizeEmail(email));
  } catch (error) {
    if ((error as { code?: string }).code === "auth/user-not-found")
      return null;
    throw new Error(
      "Firebase account lookup failed. No member data was changed.",
    );
  }
}

export interface InvitationStoreAdapter {
  create: typeof createInvitation;
  rotate: typeof reissueInvitation;
  revoke: typeof revokeInvitation;
  validate: typeof validateInvitation;
  sendCode: typeof sendInvitationCode;
  redeem: typeof redeemInvitation;
}

export const firestoreInvitationStore: InvitationStoreAdapter = {
  create: createInvitation,
  rotate: reissueInvitation,
  revoke: revokeInvitation,
  validate: validateInvitation,
  sendCode: sendInvitationCode,
  redeem: redeemInvitation,
};

export type InvitationRateLimitAdapter = typeof applyInvitationRateLimit;
export const firestoreInvitationRateLimiter: InvitationRateLimitAdapter =
  applyInvitationRateLimit;
