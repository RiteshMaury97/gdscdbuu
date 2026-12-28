import test from "node:test";
import assert from "node:assert/strict";
import {
  handlePasswordResetRequest,
  type PasswordResetRequestDependencies,
} from "../src/lib/password-reset-request.ts";

const registeredEmail = "member@example.com";
const unknownEmail = "unknown@example.com";

function makeDependencies(
  overrides: Partial<PasswordResetRequestDependencies> = {},
) {
  const calls = {
    requesterLimit: 0,
    emailLimit: 0,
    lookup: 0,
    delivery: 0,
    failures: [] as string[],
  };
  const dependencies: PasswordResetRequestDependencies = {
    requesterIdentity: () => "requester-1",
    checkRequesterLimit: async () => {
      calls.requesterLimit += 1;
      return true;
    },
    hashEmail: (email) => `hash:${email}`,
    checkEmailLimit: async () => {
      calls.emailLimit += 1;
      return true;
    },
    findAccount: async (email) => {
      calls.lookup += 1;
      return email === registeredEmail ? { uid: "member-1" } : null;
    },
    deliverResetLink: async () => {
      calls.delivery += 1;
    },
    onFailure: (stage) => calls.failures.push(stage),
    ...overrides,
  };
  return { calls, dependencies };
}

function request(email: string) {
  return new Request("https://example.com/api/auth/password-reset/request", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

async function publicResult(
  email: string,
  dependencies: PasswordResetRequestDependencies,
) {
  const response = await handlePasswordResetRequest(
    request(email),
    dependencies,
  );
  return { status: response.status, body: await response.json() };
}

test("unknown and registered emails receive the same public response", async () => {
  const { dependencies, calls } = makeDependencies();
  const unknown = await publicResult(unknownEmail, dependencies);
  const registered = await publicResult(registeredEmail, dependencies);

  assert.deepEqual(unknown, registered);
  assert.equal(unknown.status, 200);
  assert.deepEqual(calls, {
    requesterLimit: 2,
    emailLimit: 2,
    lookup: 2,
    delivery: 1,
    failures: [],
  });
});

test("email-rate-limited requests use the generic response and skip lookup", async () => {
  const { dependencies, calls } = makeDependencies({
    checkEmailLimit: async () => false,
  });
  const limited = await publicResult(registeredEmail, dependencies);
  const unknown = await publicResult(
    unknownEmail,
    makeDependencies().dependencies,
  );

  assert.deepEqual(limited, unknown);
  assert.equal(calls.lookup, 0);
  assert.equal(calls.delivery, 0);
});

test("requester-rate-limited requests use the generic response before account lookup", async () => {
  const { dependencies, calls } = makeDependencies({
    checkRequesterLimit: async () => false,
  });
  const limited = await publicResult(registeredEmail, dependencies);
  const unknown = await publicResult(
    unknownEmail,
    makeDependencies().dependencies,
  );

  assert.deepEqual(limited, unknown);
  assert.equal(calls.emailLimit, 0);
  assert.equal(calls.lookup, 0);
  assert.equal(calls.delivery, 0);
});

test("repeated requests preserve the per-email delivery limit", async () => {
  let emailRequests = 0;
  const { dependencies, calls } = makeDependencies({
    checkEmailLimit: async () => {
      emailRequests += 1;
      return emailRequests === 1;
    },
  });
  const first = await publicResult(registeredEmail, dependencies);
  const repeated = await publicResult(registeredEmail, dependencies);

  assert.deepEqual(first, repeated);
  assert.equal(calls.delivery, 1);
  assert.equal(calls.lookup, 1);
});

test("lookup and delivery failures do not expose account state or internal details", async () => {
  const lookup = makeDependencies({
    findAccount: async () => {
      throw new Error("private account lookup detail");
    },
  });
  const failedLookup = await publicResult(registeredEmail, lookup.dependencies);
  const unknown = await publicResult(
    unknownEmail,
    makeDependencies().dependencies,
  );
  assert.deepEqual(failedLookup, unknown);
  assert.deepEqual(lookup.calls.failures, ["account-lookup"]);

  const delivery = makeDependencies({
    deliverResetLink: async () => {
      throw new Error("private mail service detail");
    },
  });
  const failedDelivery = await publicResult(
    registeredEmail,
    delivery.dependencies,
  );
  assert.deepEqual(failedDelivery, unknown);
  assert.deepEqual(delivery.calls.failures, ["delivery"]);
});

test("invalid input retains validation behavior without calling providers", async () => {
  const { dependencies, calls } = makeDependencies();
  const response = await handlePasswordResetRequest(
    new Request("https://example.com/api/auth/password-reset/request", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "not-an-email" }),
    }),
    dependencies,
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: "Enter a valid email address.",
  });
  assert.equal(calls.requesterLimit, 0);
});
