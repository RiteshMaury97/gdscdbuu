import assert from "node:assert/strict";

const projectId = "demo-gdgdbuu-phase5";
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const base = `http://${emulatorHost}/v1/projects/${projectId}/databases/(default)/documents/platforms/gdg/teamMembers`;
const read = await fetch(`${base}/visible-member`);
assert.equal(read.status, 403, "public team profile documents must not be readable directly");
const write = await fetch(base, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ fields: { name: { stringValue: "Unauthorized" } } }),
});
assert.equal(write.status, 403, "public team profile documents must not be writable directly");
process.stdout.write("Denied unauthenticated team member document read and write.\n");
