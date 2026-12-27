import assert from "node:assert/strict";

const projectId = "demo-gdgdbuu-phase5";
const base = `http://127.0.0.1:8182/v1/projects/${projectId}/databases/(default)/documents/platforms/gdg/teamMembers`;
const read = await fetch(`${base}/visible-member`);
assert.equal(read.status, 403, "public team profile documents must not be readable directly");
const write = await fetch(base, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ fields: { name: { stringValue: "Unauthorized" } } }),
});
assert.equal(write.status, 403, "public team profile documents must not be writable directly");
process.stdout.write("Denied unauthenticated team member document read and write.\n");
