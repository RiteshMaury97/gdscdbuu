export type InvitationRole = "member" | "core" | "lead";
export const DEFAULT_INVITATION_TTL_HOURS = 48;

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function validExpiryHours(value?: number) {
  const hours = value ?? DEFAULT_INVITATION_TTL_HOURS;
  return Number.isInteger(hours) && hours >= 1 && hours <= 168 ? hours : null;
}

export function isInvitationUsable(
  status: string,
  expiresAtMs: number,
  now = Date.now(),
) {
  return (
    ["pending", "sent", "failed"].includes(status) &&
    Number.isFinite(expiresAtMs) &&
    expiresAtMs > now
  );
}

export function isInvitationCodeUsable(
  expiresAtMs: number,
  attempts: number,
  consumed: boolean,
  now = Date.now(),
) {
  return (
    Number.isFinite(expiresAtMs) &&
    expiresAtMs > now &&
    Number.isInteger(attempts) &&
    attempts >= 0 &&
    attempts < 5 &&
    !consumed
  );
}

export function canReissueInvitation(status: string) {
  return ["pending", "sent", "failed", "expired"].includes(status);
}

export function isInvitationRole(value: string): value is InvitationRole {
  return value === "member" || value === "core" || value === "lead";
}

export function isStrongInvitationPassword(value: string) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{12,}$/.test(value);
}

export function canManageInvitations(actorUid: string, superadminUid: string) {
  return actorUid.length > 0 && actorUid === superadminUid;
}

export function isPublicInvitationCandidate(
  requestedId: string,
  storedId: string,
  visible: boolean,
) {
  return requestedId.length > 0 && requestedId === storedId && visible;
}

export function hasDuplicateMemberEmail(
  email: string,
  memberEmails: readonly string[],
) {
  const normalized = normalizeEmail(email);
  return memberEmails.some((value) => normalizeEmail(value) === normalized);
}

export function isSuspendedAccount(...statuses: Array<unknown>) {
  return statuses.some((status) => status === "suspended");
}

export function canLinkInvitedIdentity(input: {
  invitedEmail: string;
  verifiedEmail: string;
  invitedMemberUid?: string;
  authUid: string;
  linkedUids: readonly string[];
  suspended?: boolean;
}) {
  const memberConflict = Boolean(
    input.invitedMemberUid && input.invitedMemberUid !== input.authUid,
  );
  const otherMemberConflict = input.linkedUids.some(
    (uid) => uid !== input.authUid,
  );
  return (
    normalizeEmail(input.invitedEmail) ===
      normalizeEmail(input.verifiedEmail) &&
    !memberConflict &&
    !otherMemberConflict &&
    !input.suspended
  );
}

export async function sendWithDeliveryStatus<T>(input: {
  send: () => Promise<T>;
  save: (
    status: "sent" | "failed",
    failureKind: string | null,
  ) => Promise<void>;
  classify: (error: unknown) => string;
}) {
  try {
    const result = await input.send();
    await input.save("sent", null);
    return { status: "sent" as const, result };
  } catch (error) {
    const failureKind = input.classify(error);
    await input.save("failed", failureKind);
    return { status: "failed" as const, failureKind };
  }
}
