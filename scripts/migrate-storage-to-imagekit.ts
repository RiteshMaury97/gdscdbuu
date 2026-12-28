import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

async function main() {
const dryRun =
  process.argv.includes("--dry-run") || !process.argv.includes("--execute");
const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(
  /\\n/g,
  "\n",
);
const imagekitPrivateKey = process.env.IMAGEKIT_PRIVATE_KEY;
const imagekitPublicKey = process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY;
if (
  !projectId ||
  !clientEmail ||
  !privateKey ||
  !imagekitPrivateKey ||
  !imagekitPublicKey
) {
  throw new Error(
    "Set Firebase Admin credentials and ImageKit public/private keys in .env.local.",
  );
}
const app =
  getApps()[0] ??
  initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
const db = getFirestore(app);
const collections = ["certificateTemplates", "certificates", "users", "events"];
const basicAuth = `Basic ${Buffer.from(`${imagekitPrivateKey}:`).toString("base64")}`;
let changed = 0;
let skipped = 0;
const transferred = new Map<string, Record<string, unknown>>();

async function transfer(
  url: string,
  folder: string,
): Promise<Record<string, unknown>> {
  const cached = transferred.get(url);
  if (cached) return cached;
  const source = await fetch(url);
  if (!source.ok)
    throw new Error(`Could not download a legacy file (${source.status}).`);
  const blob = await source.blob();
  const name = decodeURIComponent(
    new URL(url).pathname.split("/").pop() || "legacy-image",
  ).replace(/[^\w.-]/g, "_");
  const form = new FormData();
  form.set("file", blob, name);
  form.set("fileName", name);
  form.set("folder", folder);
  form.set("useUniqueFileName", "true");
  const response = await fetch(
    "https://upload.imagekit.io/api/v1/files/upload",
    { method: "POST", headers: { authorization: basicAuth }, body: form },
  );
  if (!response.ok)
    throw new Error(`ImageKit upload failed (${response.status}).`);
  const result = (await response.json()) as Record<string, unknown>;
  const stored = {
    url: result.url,
    fileId: result.fileId,
    filePath: result.filePath,
    width: result.width ?? 0,
    height: result.height ?? 0,
    name: result.name,
  };
  transferred.set(url, stored);
  return stored;
}

function imageKey(key: string) {
  return ["imageUrl", "photoURL", "backgroundUrl", "url"].includes(key);
}

async function convert(
  value: unknown,
  folder: string,
  parentKey = "",
): Promise<unknown> {
  if (Array.isArray(value))
    return Promise.all(value.map((item) => convert(item, folder, parentKey)));
  if (!value || typeof value !== "object") {
    if (
      typeof value === "string" &&
      imageKey(parentKey) &&
      value.includes("firebasestorage.googleapis.com")
    ) {
      if (dryRun) {
        changed++;
        return {
          url: value,
          fileId: "DRY_RUN",
          filePath: "",
          width: 0,
          height: 0,
          name: "legacy",
        };
      }
      changed++;
      return transfer(value, parentKey === "url" ? "/gdg-dbuu/fonts" : folder);
    }
    if (
      typeof value === "string" &&
      value.includes("firebasestorage.googleapis.com")
    )
      skipped++;
    return value;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const transformed = await convert(item, folder, key);
    if (
      imageKey(key) &&
      transformed &&
      typeof transformed === "object" &&
      "url" in transformed
    ) {
      const image = transformed as Record<string, unknown>;
      result[key] = image.url;
      result[
        key === "photoURL" ? "photo" : key === "url" ? "storedImage" : "image"
      ] = image;
    } else result[key] = transformed;
  }
  return result;
}

for (const collectionName of collections) {
  const snapshot = await db
    .collection(`platforms/gdg/${collectionName}`)
    .get();
  for (const document of snapshot.docs) {
    const before = changed;
    const next = (await convert(
      document.data(),
      `/gdg-dbuu/${collectionName === "certificateTemplates" ? "certificate-templates" : collectionName === "certificates" ? "certificate-assets" : collectionName === "users" ? "profiles" : "events"}`,
    )) as Record<string, unknown>;
    if (changed > before && !dryRun)
      await document.ref.set(next, { merge: true });
  }
}
console.log(
  `${dryRun ? "Dry run" : "Migration"} finished: ${changed} ImageKit file(s) ${dryRun ? "would be uploaded" : "uploaded"}; ${skipped} other Firebase Storage URL(s) need manual review.`,
);
if (dryRun)
  console.log(
    "No data was changed. Run with --execute only after reviewing this output.",
  );
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Storage-to-ImageKit migration failed.",
  );
  process.exitCode = 1;
});
