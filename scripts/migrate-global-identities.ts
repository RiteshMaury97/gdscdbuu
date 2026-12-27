import { getAuth } from "firebase-admin/auth";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const args = new Set(process.argv.slice(2));
const execute = args.has("--execute");
const confirmedProject = process.argv
  .find((arg) => arg.startsWith("--confirm-project="))
  ?.split("=")[1];

async function main() {
  const projectId =
    process.env.FIREBASE_ADMIN_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    "";
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(
    /\\n/g,
    "\n",
  );
  if (!projectId || !clientEmail || !privateKey)
    throw new Error("Set Firebase Admin credentials in .env.local.");
  const app =
    getApps()[0] ??
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  const db = getFirestore(app);
  if (execute && (!confirmedProject || confirmedProject !== projectId))
    throw new Error(
      "Writes require --confirm-project=<exact Firebase project ID>.",
    );
  if (execute && !projectId.startsWith("demo-"))
    throw new Error(
      "This migration write mode is restricted to demo Firebase projects.",
    );
  const collections = ["gdg", "awsSbgl"] as const;
  const identities = new Map<string, { platforms: string[]; email: string }>();
  for (const platform of collections) {
    const snapshot = await db
      .collection(`platforms/${platform}/users`)
      .limit(10000)
      .get();
    for (const document of snapshot.docs) {
      const prior = identities.get(document.id);
      identities.set(document.id, {
        platforms: [...(prior?.platforms ?? []), platform],
        email: String(document.data().email ?? prior?.email ?? ""),
      });
    }
  }
  const globalSnapshot = await db.collection("globalUsers").limit(10000).get();
  const existing = new Set(globalSnapshot.docs.map((document) => document.id));
  const emailToUids = new Map<string, string[]>();
  for (const [uid, record] of identities) {
    const key = record.email.trim().toLowerCase();
    if (key) emailToUids.set(key, [...(emailToUids.get(key) ?? []), uid]);
  }
  const duplicates = [...emailToUids]
    .filter(([, uids]) => uids.length > 1)
    .map(([email, uids]) => ({ email, uids }));
  const missing = [...identities].filter(([uid]) => !existing.has(uid));
  const report = {
    mode: execute ? "execute" : "dry-run",
    projectId,
    platformUsers: identities.size,
    globalUsers: existing.size,
    missingGlobalIdentity: missing.length,
    duplicateNormalizedEmails: duplicates.length,
    duplicateDetails: duplicates,
    preservedFirebaseUids: true,
  };
  console.log(JSON.stringify(report, null, 2));
  if (!execute) return;
  const auth = getAuth();
  let written = 0;
  for (const [uid, profile] of missing) {
    const user = await auth.getUser(uid);
    await db
      .doc(`globalUsers/${uid}`)
      .set(
        {
          uid,
          email: user.email ?? profile.email,
          displayName: user.displayName ?? "",
          photoURL: user.photoURL ?? "",
          emailVerified: user.emailVerified,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
    written++;
  }
  console.log(
    JSON.stringify(
      { written, skippedExisting: identities.size - missing.length },
      null,
      2,
    ),
  );
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Identity migration failed.",
  );
  process.exitCode = 1;
});
