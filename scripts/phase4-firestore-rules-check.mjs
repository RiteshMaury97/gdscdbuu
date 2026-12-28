import assert from "node:assert/strict";

const projectId = "demo-gdgdbuu-phase4";
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const base = `http://${emulatorHost}/v1/projects/${projectId}/databases/(default)/documents/platforms/gdg`;
const collections = [
  "tasks",
  "taskAssignments",
  "taskSubmissions",
  "taskComments",
  "taskActivity",
  "personalTodos",
];

for (const collection of collections) {
  const read = await fetch(`${base}/${collection}/unauthorized-probe`);
  assert.equal(
    read.status,
    403,
    `${collection} should deny unauthenticated reads`,
  );
  const write = await fetch(`${base}/${collection}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fields: { probe: { stringValue: "must be denied" } },
    }),
  });
  assert.equal(
    write.status,
    403,
    `${collection} should deny unauthenticated writes`,
  );
  process.stdout.write(
    `Denied unauthenticated read and write: ${collection}\n`,
  );
}
process.stdout.write(`Verified ${collections.length} Phase 4 collections.\n`);
