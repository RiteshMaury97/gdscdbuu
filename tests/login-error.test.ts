import test from "node:test";
import assert from "node:assert/strict";
import { getLoginErrorMessage } from "../src/lib/login-error.ts";

test("unknown email and incorrect credential codes share one message", () => {
  const messages = [
    "auth/user-not-found",
    "auth/wrong-password",
    "auth/invalid-credential",
    "auth/invalid-login-credentials",
    "auth/user-disabled",
  ].map((code) => getLoginErrorMessage({ code, message: `private ${code}` }));

  assert.equal(new Set(messages).size, 1);
  assert.equal(messages[0], "Email or password is incorrect. Please try again.");
});

test("invalid email keeps a useful validation message", () => {
  assert.equal(
    getLoginErrorMessage({ code: "auth/invalid-email", message: "private" }),
    "Enter a valid email address.",
  );
});

test("network failure keeps a safe connectivity message", () => {
  assert.equal(
    getLoginErrorMessage({
      code: "auth/network-request-failed",
      message: "private network detail",
    }),
    "Could not connect. Check your internet connection and try again.",
  );
});

test("temporary Firebase failures do not expose account-specific details", () => {
  const messages = ["auth/internal-error", "auth/too-many-requests"].map(
    (code) => getLoginErrorMessage({ code, message: `private ${code}` }),
  );
  assert.equal(new Set(messages).size, 1);
  assert.match(messages[0] ?? "", /temporarily unavailable/);
});

test("unexpected errors never expose their message", () => {
  assert.equal(
    getLoginErrorMessage(new Error("private Firebase response")),
    "Could not sign in. Please try again.",
  );
  assert.equal(getLoginErrorMessage(null), "Could not sign in. Please try again.");
});
