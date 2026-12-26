import test from "node:test";
import assert from "node:assert/strict";
import {
  canLinkInvitedIdentity,
  canManageInvitations,
  canReissueInvitation,
  hasDuplicateMemberEmail,
  isInvitationRole,
  isInvitationCodeUsable,
  isPublicInvitationCandidate,
  isInvitationUsable,
  isSuspendedAccount,
  isStrongInvitationPassword,
  normalizeEmail,
  sendWithDeliveryStatus,
  validExpiryHours,
} from "../src/lib/invitation-policy.ts";
import { parsePersonalProfileInput } from "../src/lib/profile-update.ts";
import { buildCentralActivityRecord } from "../src/lib/activity-record.ts";

test("invitation email lookup uses normalized addresses", () => {
  assert.equal(
    normalizeEmail("  New.Member@Example.COM "),
    "new.member@example.com",
  );
});

test("invitation expiry uses 48 hours by default and enforces bounds", () => {
  assert.equal(validExpiryHours(), 48);
  assert.equal(validExpiryHours(1), 1);
  assert.equal(validExpiryHours(168), 168);
  assert.equal(validExpiryHours(0), null);
  assert.equal(validExpiryHours(169), null);
});

test("only live, unconsumed invitation states can be redeemed", () => {
  const now = 1_000;
  assert.equal(isInvitationUsable("pending", 1_001, now), true);
  assert.equal(isInvitationUsable("sent", 1_001, now), true);
  assert.equal(isInvitationUsable("failed", 1_001, now), true);
  for (const state of [
    "expired",
    "revoked",
    "redeemed",
    "superseded",
    "unknown",
  ]) {
    assert.equal(isInvitationUsable(state, 1_001, now), false);
  }
  assert.equal(isInvitationUsable("sent", 1_000, now), false);
});

test("invitation email codes expire, cap attempts, and cannot be reused", () => {
  assert.equal(isInvitationCodeUsable(2_000, 0, false, 1_000), true);
  assert.equal(isInvitationCodeUsable(1_000, 0, false, 1_000), false);
  assert.equal(isInvitationCodeUsable(2_000, 5, false, 1_000), false);
  assert.equal(isInvitationCodeUsable(2_000, 1, true, 1_000), false);
});

test("only current invitation states can be reissued", () => {
  for (const state of ["pending", "sent", "failed", "expired"]) {
    assert.equal(canReissueInvitation(state), true);
  }
  for (const state of ["revoked", "redeemed", "superseded", "unknown"]) {
    assert.equal(canReissueInvitation(state), false);
  }
});

test("invitation roles cannot grant admin or superadmin", () => {
  assert.equal(isInvitationRole("member"), true);
  assert.equal(isInvitationRole("core"), true);
  assert.equal(isInvitationRole("lead"), true);
  assert.equal(isInvitationRole("admin"), false);
  assert.equal(isInvitationRole("superadmin"), false);
});

test("new passwords require length, mixed case, number and symbol", () => {
  assert.equal(isStrongInvitationPassword("SecurePass123!"), true);
  assert.equal(isStrongInvitationPassword("short1!A"), false);
  assert.equal(isStrongInvitationPassword("alllowercase123!"), false);
});

test("only the configured superadmin can create or manage invitations", () => {
  assert.equal(canManageInvitations("superadmin-uid", "superadmin-uid"), true);
  assert.equal(canManageInvitations("lead-uid", "superadmin-uid"), false);
  assert.equal(canManageInvitations("", "superadmin-uid"), false);
});

test("invitation targets must be existing public team members", () => {
  assert.equal(isPublicInvitationCandidate("team-1", "team-1", true), true);
  assert.equal(isPublicInvitationCandidate("team-1", "team-1", false), false);
  assert.equal(isPublicInvitationCandidate("new-id", "", true), false);
  assert.equal(isPublicInvitationCandidate("other-id", "team-1", true), false);
});

test("duplicate email detection normalizes case and whitespace", () => {
  assert.equal(
    hasDuplicateMemberEmail(" NEW@EXAMPLE.COM ", ["new@example.com"]),
    true,
  );
  assert.equal(
    hasDuplicateMemberEmail("new@example.com", ["other@example.com"]),
    false,
  );
});

test("mail success and failure both persist a safe delivery state", async () => {
  const saved: Array<["sent" | "failed", string | null]> = [];
  const success = await sendWithDeliveryStatus({
    send: async () => "message-id",
    save: async (status, failure) => {
      saved.push([status, failure]);
    },
    classify: () => "unknown",
  });
  assert.equal(success.status, "sent");
  assert.deepEqual(saved.at(-1), ["sent", null]);
  const failure = await sendWithDeliveryStatus({
    send: async () => {
      throw new Error("private SMTP response with link token");
    },
    save: async (status, kind) => {
      saved.push([status, kind]);
    },
    classify: () => "network",
  });
  assert.equal(failure.status, "failed");
  assert.deepEqual(saved.at(-1), ["failed", "network"]);
  assert.equal("error" in failure, false);
});

test("valid, expired, revoked, redeemed, and superseded invitations fail closed", () => {
  assert.equal(isInvitationUsable("sent", 20_000, 10_000), true);
  assert.equal(isInvitationUsable("sent", 10_000, 10_000), false);
  for (const status of ["revoked", "redeemed", "superseded", "expired"]) {
    assert.equal(isInvitationUsable(status, 20_000, 10_000), false, status);
  }
  assert.equal(
    isInvitationUsable("redeemed", 20_000, 10_000),
    false,
    "replay is rejected after the first redemption",
  );
});

test("reissue invalidates the previous invitation state", () => {
  assert.equal(canReissueInvitation("sent"), true);
  assert.equal(isInvitationUsable("superseded", Date.now() + 1000), false);
  assert.equal(canReissueInvitation("superseded"), false);
});

test("existing account linking requires verified matching email and no UID conflict", () => {
  assert.equal(
    canLinkInvitedIdentity({
      invitedEmail: " Member@Example.com ",
      verifiedEmail: "member@example.com",
      authUid: "uid-a",
      linkedUids: [],
    }),
    true,
  );
  assert.equal(
    canLinkInvitedIdentity({
      invitedEmail: "member@example.com",
      verifiedEmail: "other@example.com",
      authUid: "uid-a",
      linkedUids: [],
    }),
    false,
  );
  assert.equal(
    canLinkInvitedIdentity({
      invitedEmail: "member@example.com",
      verifiedEmail: "member@example.com",
      invitedMemberUid: "uid-b",
      authUid: "uid-a",
      linkedUids: [],
    }),
    false,
  );
  assert.equal(
    canLinkInvitedIdentity({
      invitedEmail: "member@example.com",
      verifiedEmail: "member@example.com",
      authUid: "uid-a",
      linkedUids: ["uid-b"],
    }),
    false,
  );
  assert.equal(
    canLinkInvitedIdentity({
      invitedEmail: "member@example.com",
      verifiedEmail: "member@example.com",
      authUid: "uid-a",
      linkedUids: [],
      suspended: true,
    }),
    false,
  );
});

test("profile updates accept personal fields and reject protected fields", () => {
  const parsed = parsePersonalProfileInput(
    {
      bio: "I build useful things.",
      skills: ["TypeScript", "TypeScript"],
      linkedin: "https://www.linkedin.com/in/member",
      photo: null,
    },
    "uid-a",
  );
  assert.deepEqual(parsed.skills, ["TypeScript"]);
  for (const field of [
    "email",
    "role",
    "status",
    "course",
    "department",
    "platform",
  ]) {
    assert.throws(() =>
      parsePersonalProfileInput(
        {
          bio: "A short profile bio.",
          skills: [],
          linkedin: "",
          [field]: "forged",
        },
        "uid-a",
      ),
    );
  }
  assert.throws(() =>
    parsePersonalProfileInput(
      {
        bio: "A short profile bio.",
        skills: [],
        linkedin: "https://example.com/",
        photo: null,
      },
      "uid-a",
    ),
  );
});

test("suspended members remain blocked", () => {
  assert.equal(isSuspendedAccount("active", "active"), false);
  assert.equal(isSuspendedAccount("suspended", "active"), true);
  assert.equal(isSuspendedAccount("active", "active", "suspended"), true);
});

test("central activity records retain actor, target, result, UTC timestamp, and correlation ID", () => {
  const timestamp = new Date("2026-12-26T12:00:00.000Z");
  const record = buildCentralActivityRecord(
    {
      uid: "actor-1",
      platform: "gdg",
      website: "example.org",
      type: "INVITATION_SENT",
      description: "Invitation email delivered.",
      targetType: "invitation",
      targetId: "invite-1",
      success: true,
    },
    "event-1",
    timestamp,
    "correlation-1",
  );
  assert.equal(record.uid, "actor-1");
  assert.equal(record.targetId, "invite-1");
  assert.equal(record.success, true);
  assert.equal(record.createdAt, timestamp);
  assert.equal(record.correlationId, "correlation-1");
  assert.equal("token" in record, false);
  assert.equal("password" in record, false);
});
