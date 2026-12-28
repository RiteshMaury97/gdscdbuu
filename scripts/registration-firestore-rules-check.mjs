import assert from "node:assert/strict";

const projectId = "demo-gdgdbuu-registration";
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const base = `http://${emulatorHost}/v1/projects/${projectId}/databases/(default)/documents/platforms/gdg/events`;

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function memberToken(uid) {
  const header = encode({ alg: "none", typ: "JWT" });
  const payload = encode({
    iss: `https://securetoken.google.com/${projectId}`,
    aud: projectId,
    auth_time: 1,
    user_id: uid,
    sub: uid,
    iat: 1,
    exp: 4_102_444_800,
    firebase: { sign_in_provider: "password", identities: {} },
  });
  return `${header}.${payload}.`;
}

async function request(path, options = {}) {
  return fetch(`${base}/${path}`, {
    ...options,
    headers: {
      authorization: `Bearer ${options.owner ? "owner" : memberToken("member-1")}`,
      ...(options.body ? { "content-type": "application/json" } : {}),
      ...options.headers,
    },
  });
}

const seeded = await request("event-existing/registrations/member-1", {
  method: "PATCH",
  owner: true,
  body: JSON.stringify({
    fields: {
      uid: { stringValue: "member-1" },
      status: { stringValue: "registered" },
      organizationId: { stringValue: "gdg" },
    },
  }),
});
assert.equal(
  seeded.status,
  200,
  "emulator owner can seed an existing registration",
);

const ownRead = await request("event-existing/registrations/member-1");
assert.equal(
  ownRead.status,
  200,
  "members retain read access to their registration",
);

const create = await request("event-new/registrations?documentId=member-1", {
  method: "POST",
  body: JSON.stringify({
    fields: {
      uid: { stringValue: "member-1" },
      status: { stringValue: "registered" },
      organizationId: { stringValue: "gdg" },
    },
  }),
});
assert.equal(
  create.status,
  403,
  "direct client registration creation is denied",
);

const cancel = await request(
  "event-existing/registrations/member-1?updateMask.fieldPaths=status",
  {
    method: "PATCH",
    body: JSON.stringify({ fields: { status: { stringValue: "cancelled" } } }),
  },
);
assert.equal(cancel.status, 403, "direct client cancellation is denied");

const remove = await request("event-existing/registrations/member-1", {
  method: "DELETE",
});
assert.equal(remove.status, 403, "direct client deletion is denied");

process.stdout.write(
  "Verified own registration reads and denied direct create, cancellation and deletion.\n",
);
