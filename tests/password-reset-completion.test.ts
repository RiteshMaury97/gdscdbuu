import test from "node:test";
import assert from "node:assert/strict";
import {
  completePasswordReset,
  type PasswordResetCompletionDependencies,
} from "../src/lib/password-reset-completion.ts";

test("password reset updates the credential before revoking existing sessions", async () => {
  const calls: string[] = [];
  const dependencies: PasswordResetCompletionDependencies = {
    updatePassword: async (uid, password) => {
      calls.push(`password:${uid}:${password}`);
    },
    revokeSessions: async (uid) => {
      calls.push(`revoke:${uid}`);
    },
  };

  await completePasswordReset("member-1", "new-password", dependencies);

  assert.deepEqual(calls, [
    "password:member-1:new-password",
    "revoke:member-1",
  ]);
});

test("password reset does not report completion if session revocation fails", async () => {
  let passwordUpdated = false;
  const dependencies: PasswordResetCompletionDependencies = {
    updatePassword: async () => {
      passwordUpdated = true;
    },
    revokeSessions: async () => {
      throw new Error("session backend unavailable");
    },
  };

  await assert.rejects(
    completePasswordReset("member-1", "new-password", dependencies),
    /session backend unavailable/,
  );
  assert.equal(passwordUpdated, true);
});
