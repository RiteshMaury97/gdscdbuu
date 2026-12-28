import test from "node:test";
import assert from "node:assert/strict";
import {
  hasSecondFactor,
  isRecentAuthentication,
  requiresAdminMfa,
} from "../src/lib/auth/security-policy.ts";

test("administrator roles require a second factor while member roles remain optional", () => {
  assert.equal(requiresAdminMfa("admin"), true);
  assert.equal(requiresAdminMfa("lead"), true);
  assert.equal(requiresAdminMfa("superadmin"), true);
  assert.equal(requiresAdminMfa("member"), false);
  assert.equal(requiresAdminMfa("core"), false);
});

test("second factor policy accepts only a TOTP factor", () => {
  assert.equal(hasSecondFactor("totp"), true);
  assert.equal(hasSecondFactor("phone"), false);
  assert.equal(hasSecondFactor(""), false);
  assert.equal(hasSecondFactor(undefined), false);
});

test("step-up authentication accepts recent past auth times and rejects stale or future times", () => {
  assert.equal(isRecentAuthentication(995, 1000, 5), true);
  assert.equal(isRecentAuthentication(994, 1000, 5), false);
  assert.equal(isRecentAuthentication(1001, 1000, 5), false);
  assert.equal(isRecentAuthentication("1000", 1000, 5), false);
});
