import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import {
  FieldPath,
  getFirestore,
  type DocumentData,
  type DocumentReference,
} from "firebase-admin/firestore";

type SourcePlan = {
  path: string;
  transform?: (data: DocumentData, id: string) => DocumentData;
};
type CollectionPlan = { destination: string; sources: SourcePlan[] };
type ReportEntry = {
  destination: string;
  sources: string[];
  sourceDocuments: number;
  nestedDocuments: number;
  created: number;
  identical: number;
  conflicts: string[];
  nestedCollections: number;
  nestedCollectionPaths: string[];
  errors: string[];
};
type PendingWrite = {
  target: DocumentReference;
  data: DocumentData;
  entry: ReportEntry;
};

const execute = process.argv.includes("--execute");
const verify = process.argv.includes("--verify");
if (execute && verify) throw new Error("Choose either --execute or --verify.");
if (!execute && !verify && !process.argv.includes("--dry-run")) {
  console.log(
    "Dry run is the default. Use --execute to copy or --verify to compare.",
  );
}

const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(
  /\\n/g,
  "\n",
);
if (!projectId || !clientEmail || !privateKey) {
  throw new Error(
    "Set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, and FIREBASE_ADMIN_PRIVATE_KEY.",
  );
}

const app =
  getApps()[0] ??
  initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
const db = getFirestore(app);
const pageSize = 400;
const pendingWrites: PendingWrite[] = [];
const dryRunDestinations = new Map<string, DocumentData>();
const platformCollection = (name: string) => `platforms/gdg/${name}`;
const orgCollection = (name: string) => `organizations/gdg/${name}`;

const plans: CollectionPlan[] = [
  {
    destination: platformCollection("applications"),
    sources: [{ path: "applications" }],
  },
  {
    destination: platformCollection("auditLog"),
    sources: [{ path: "auditLog" }, { path: orgCollection("auditLogs") }],
  },
  {
    destination: platformCollection("certificateTemplates"),
    sources: [
      { path: "certificateTemplates" },
      { path: orgCollection("certificateTemplates") },
    ],
  },
  {
    destination: platformCollection("certificateVerifyLimits"),
    sources: [
      { path: "certificateVerifyLimits" },
      { path: "organizations/gdg/security/rateLimits/certificateVerifyLimits" },
    ],
  },
  {
    destination: platformCollection("certificates"),
    sources: [
      { path: "certificates" },
      { path: orgCollection("certificates") },
    ],
  },
  {
    destination: platformCollection("counters"),
    sources: [{ path: "counters" }, { path: orgCollection("counters") }],
  },
  {
    destination: platformCollection("events"),
    sources: [
      { path: "events", transform: (data) => data },
      { path: orgCollection("events"), transform: (data) => data },
    ],
  },
  {
    destination: platformCollection("mailQuota"),
    sources: [{ path: "mailQuota" }, { path: orgCollection("mailQuota") }],
  },
  {
    destination: platformCollection("passwordResetRate"),
    sources: [
      { path: "passwordResetRate" },
      { path: "organizations/gdg/security/rateLimits/passwordResetRate" },
    ],
  },
  {
    destination: platformCollection("passwordResetTokens"),
    sources: [
      { path: "passwordResetTokens" },
      { path: "organizations/gdg/security/tokens/passwordResetTokens" },
    ],
  },
  {
    destination: platformCollection("subscribers"),
    sources: [{ path: "subscribers" }, { path: orgCollection("subscribers") }],
  },
  {
    destination: platformCollection("teamMembers"),
    sources: [{ path: "teamMembers" }, { path: orgCollection("teamMembers") }],
  },
  {
    destination: platformCollection("teamSlugIndex"),
    sources: [
      { path: "teamSlugIndex" },
      { path: orgCollection("teamSlugIndex") },
    ],
  },
  {
    destination: platformCollection("userAccess"),
    sources: [{ path: "userAccess" }],
  },
  {
    destination: platformCollection("users"),
    sources: [{ path: "users" }, { path: orgCollection("members") }],
  },
];

function normalized(value: unknown): unknown {
  if (value instanceof Date) return { __date: value.toISOString() };
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return { __date: (value.toDate() as Date).toISOString() };
  }
  if (
    value &&
    typeof value === "object" &&
    "path" in value &&
    typeof value.path === "string"
  ) {
    return { __ref: value.path };
  }
  if (Array.isArray(value)) return value.map(normalized);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, normalized(item)]),
    );
  }
  return value;
}
const equal = (left: unknown, right: unknown) =>
  JSON.stringify(normalized(left)) === JSON.stringify(normalized(right));

async function flushPendingWrites() {
  const group = pendingWrites.splice(0, pageSize);
  if (!group.length) return;
  const batch = db.batch();
  for (const item of group) batch.create(item.target, item.data);
  try {
    await batch.commit();
  } catch (error) {
    for (const item of group) {
      try {
        await item.target.create(item.data);
      } catch (individualError) {
        item.entry.created--;
        item.entry.errors.push(
          `${item.target.path}: batched and individual create failed (${String(error)}; ${String(individualError)})`,
        );
      }
    }
  }
}

async function copyDocument(
  source: DocumentReference,
  target: DocumentReference,
  data: DocumentData,
  entry: ReportEntry,
  nested = false,
) {
  if (nested) entry.nestedDocuments++;
  const existing = await target.get();
  if (!existing.exists) {
    if (verify)
      entry.conflicts.push(`${target.path}: missing destination document`);
    else if (execute) {
      pendingWrites.push({ target, data, entry });
      entry.created++;
      if (pendingWrites.length >= pageSize) await flushPendingWrites();
    } else {
      const planned = dryRunDestinations.get(target.path);
      if (planned && equal(planned, data)) entry.identical++;
      else if (planned)
        entry.conflicts.push(
          `${target.path}: source documents differ; destination left untouched`,
        );
      else {
        dryRunDestinations.set(target.path, data);
        entry.created++;
      }
    }
  } else if (equal(existing.data(), data)) {
    entry.identical++;
  } else {
    entry.conflicts.push(`${target.path}: destination differs; left untouched`);
  }

  for (const sourceCollection of await source.listCollections()) {
    entry.nestedCollections++;
    entry.nestedCollectionPaths.push(sourceCollection.path);
    const targetCollection = target.collection(sourceCollection.id);
    let lastId: string | undefined;
    while (true) {
      let query = sourceCollection
        .orderBy(FieldPath.documentId())
        .limit(pageSize);
      if (lastId) query = query.startAfter(lastId);
      const snapshot = await query.get();
      if (snapshot.empty) break;
      for (const child of snapshot.docs) {
        const childData = child.data();
        const migratedData =
          sourceCollection.id === "registrations"
            ? { ...childData, organizationId: "gdg" }
            : childData;
        await copyDocument(
          child.ref,
          targetCollection.doc(child.id),
          migratedData,
          entry,
          true,
        );
        lastId = child.id;
      }
      if (snapshot.size < pageSize) break;
    }
  }
}

async function main() {
  const entries: ReportEntry[] = [];
  for (const plan of plans) {
    const entry: ReportEntry = {
      destination: plan.destination,
      sources: plan.sources.map((source) => source.path),
      sourceDocuments: 0,
      nestedDocuments: 0,
      created: 0,
      identical: 0,
      conflicts: [],
      nestedCollections: 0,
      nestedCollectionPaths: [],
      errors: [],
    };
    for (const sourcePlan of plan.sources) {
      const source = db.collection(sourcePlan.path);
      let lastId: string | undefined;
      while (true) {
        let query = source.orderBy(FieldPath.documentId()).limit(pageSize);
        if (lastId) query = query.startAfter(lastId);
        const snapshot = await query.get();
        if (snapshot.empty) break;
        for (const document of snapshot.docs) {
          entry.sourceDocuments++;
          const data = sourcePlan.transform
            ? sourcePlan.transform(document.data(), document.id)
            : document.data();
          await copyDocument(
            document.ref,
            db.collection(plan.destination).doc(document.id),
            data,
            entry,
          );
          lastId = document.id;
        }
        if (snapshot.size < pageSize) break;
      }
      if (execute) await flushPendingWrites();
    }
    entries.push(entry);
  }
  if (execute) await flushPendingWrites();

  const platformRef = db.doc("platforms/gdg");
  const platformBefore = await platformRef.get();
  let platformDocumentCreated = false;
  let platformDocumentConflict: string | null = null;
  if (!platformBefore.exists) {
    if (verify) {
      platformDocumentConflict = "platforms/gdg: missing organization document";
    } else if (execute) {
      try {
        await platformRef.create({ platformId: "gdg" });
        platformDocumentCreated = true;
      } catch (error) {
        const after = await platformRef.get();
        if (!after.exists) throw error;
      }
    }
  }

  const topLevelCollections = (await db.listCollections())
    .map((collection) => collection.id)
    .sort();
  const report = {
    mode: verify ? "verify" : execute ? "execute" : "dry-run",
    generatedAt: new Date().toISOString(),
    topLevelCollections,
    platformDocumentExists: (await platformRef.get()).exists,
    platformDocumentCreated,
    platformDocumentConflict,
    entries,
    totals: entries.reduce(
      (total, entry) => ({
        sourceDocuments: total.sourceDocuments + entry.sourceDocuments,
        nestedDocuments: total.nestedDocuments + entry.nestedDocuments,
        created: total.created + entry.created,
        identical: total.identical + entry.identical,
        conflicts: total.conflicts + entry.conflicts.length,
        errors: total.errors + entry.errors.length,
        nestedCollections: total.nestedCollections + entry.nestedCollections,
      }),
      {
        sourceDocuments: 0,
        nestedDocuments: 0,
        created: 0,
        identical: 0,
        conflicts: 0,
        errors: 0,
        nestedCollections: 0,
      },
    ),
  };

  await mkdir("reports", { recursive: true });
  const reportPath = join(
    "reports",
    `firestore-platform-migration-${report.mode}-${Date.now()}.json`,
  );
  await appendFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(report, null, 2));
  console.log(`Detailed report: ${reportPath}`);
  if (
    report.totals.conflicts ||
    report.totals.errors ||
    platformDocumentConflict
  )
    process.exitCode = 1;
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Firestore platform migration failed.",
  );
  process.exitCode = 1;
});
