import test from "node:test";
import assert from "node:assert/strict";
import {
  assertRegistrationIsNew,
  decideEventRegistration,
  decrementRegistrationCounts,
  promoteWaitlistedCount,
  type RegistrationPolicyEvent,
} from "../src/lib/event-registration-policy.ts";

const now = Date.parse("2026-12-28T12:00:00.000Z");
const member = { year: 2, branch: "CSE" };

function event(overrides: Partial<RegistrationPolicyEvent> = {}) {
  return {
    status: "published",
    startAt: new Date(now + 60_000),
    registration: { open: true },
    counts: { registered: 0, waitlisted: 0, attended: 0 },
    ...overrides,
  } satisfies RegistrationPolicyEvent;
}

function decide(
  selectedEvent: RegistrationPolicyEvent,
  email = "member@dbuu.ac.in",
) {
  return decideEventRegistration({
    event: selectedEvent,
    email,
    profile: member,
    now,
  });
}

test("unpublished or closed events reject registration", () => {
  assert.throws(
    () => decide(event({ status: "draft" })),
    /Registration is not available/,
  );
  assert.throws(
    () => decide(event({ registration: { open: false } })),
    /Registration is closed/,
  );
  assert.throws(
    () =>
      decide(
        event({
          registration: { open: true, opensAt: new Date(now + 1) },
        }),
      ),
    /Registration is closed/,
  );
  assert.throws(
    () =>
      decide(
        event({
          registration: { open: true, closesAt: new Date(now - 1) },
        }),
      ),
    /Registration is closed/,
  );
});

test("DBUU and restricted profile eligibility are enforced", () => {
  assert.throws(
    () =>
      decide(
        event({ registration: { open: true, eligibility: "dbuu_only" } }),
        "member@example.com",
      ),
    /Only DBUU student accounts/,
  );
  assert.throws(
    () =>
      decide(
        event({
          registration: {
            open: true,
            eligibility: "restricted",
            allowedYears: [3],
          },
        }),
      ),
    /eligibility requirements/,
  );
  assert.throws(
    () =>
      decide(
        event({
          registration: {
            open: true,
            eligibility: "restricted",
            allowedBranches: ["ECE"],
          },
        }),
      ),
    /eligibility requirements/,
  );
});

test("approval-required registrations count toward capacity as pending", () => {
  assert.deepEqual(
    decide(
      event({ registration: { open: true, requireApproval: true } }),
    ),
    {
      status: "pending",
      counts: { registered: 1, waitlisted: 0, attended: 0 },
    },
  );
});

test("capacity rejects registrations without waitlist and queues full events", () => {
  const counts = { registered: 2, waitlisted: 1, attended: 0 };
  assert.throws(
    () =>
      decide(
        event({
          registration: { open: true, capacity: 2, waitlist: false },
          counts,
        }),
      ),
    /event is full/,
  );
  assert.deepEqual(
    decide(
      event({
        registration: { open: true, capacity: 2, waitlist: true },
        counts,
      }),
    ),
    {
      status: "waitlisted",
      counts: { registered: 2, waitlisted: 2, attended: 0 },
    },
  );
});

test("duplicate registrations are rejected by the existing transaction guard", () => {
  assert.doesNotThrow(() => assertRegistrationIsNew(false));
  assert.throws(
    () => assertRegistrationIsNew(true),
    /already have a registration/,
  );
});

test("cancellation decrements the correct count and promotion keeps totals consistent", () => {
  assert.deepEqual(
    decrementRegistrationCounts(
      { registered: 2, waitlisted: 1, attended: 1 },
      "registered",
    ),
    { registered: 1, waitlisted: 1, attended: 1 },
  );
  assert.deepEqual(
    decrementRegistrationCounts(
      { registered: 2, waitlisted: 1, attended: 1 },
      "waitlisted",
    ),
    { registered: 2, waitlisted: 0, attended: 1 },
  );
  assert.deepEqual(
    promoteWaitlistedCount({ registered: 1, waitlisted: 1, attended: 0 }),
    { registered: 2, waitlisted: 0, attended: 0 },
  );
  assert.deepEqual(
    decrementRegistrationCounts({ registered: 0, waitlisted: 0 }, "registered"),
    { registered: 0, waitlisted: 0, attended: 0 },
  );
});
