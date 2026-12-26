import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import { serverEnv } from "@/lib/env";
import { gdgPaths } from "@/lib/firestore-paths";

function hash(value: string, day: string) {
  const key =
    serverEnv("NEWSLETTER_SECRET") || serverEnv("FIREBASE_ADMIN_PRIVATE_KEY");
  if (!key)
    throw new Error("Server secret unavailable for verification rate limits.");
  return createHmac("sha256", key).update(`${day}:${value}`).digest("hex");
}

export function tokensMatch(saved: unknown, provided: string | undefined) {
  if (typeof saved !== "string" || !provided) return false;
  const left = createHash("sha256").update(saved).digest();
  const right = createHash("sha256").update(provided).digest();
  return timingSafeEqual(left, right) && saved.length === provided.length;
}

export async function allowVerifyRequest(ip: string) {
  const db = getAdminFirestore();
  const now = new Date();
  const minute = now.toISOString().slice(0, 16);
  const day = now.toISOString().slice(0, 10);
  const ipHash = hash(ip, day);
  const rateRef = db.doc(
    gdgPaths.certificateVerifyLimit(hash(`${minute}:${ipHash}`, day)),
  );
  const count = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(rateRef);
    const next = Number(snapshot.data()?.count ?? 0) + 1;
    transaction.set(rateRef, {
      count: next,
      minute,
      expiresAt: new Date(now.getTime() + 48 * 60 * 60 * 1000),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return next;
  });
  return { allowed: count <= 30, ipHash };
}

function browserFamily(userAgent: string) {
  if (/Edg\//i.test(userAgent)) return "Edge";
  if (/Firefox\//i.test(userAgent)) return "Firefox";
  if (/Chrome\//i.test(userAgent) && !/Edg\//i.test(userAgent)) return "Chrome";
  if (/Safari\//i.test(userAgent) && !/Chrome\//i.test(userAgent))
    return "Safari";
  return "Other";
}

export function isLikelyBot(userAgent: string) {
  return /bot|crawler|spider|preview|slack|whatsapp|facebookexternalhit|discord|linkedin/i.test(
    userAgent,
  );
}

export async function recordVerification(options: {
  certId: string;
  result: "valid" | "revoked" | "bad_token";
  source: "qr" | "link" | "manual";
  country?: string;
  userAgent: string;
  ipHash: string;
}) {
  const db = getAdminFirestore();
  const certRef = db.doc(`platforms/gdg/certificates/${options.certId}`);
  await db.runTransaction(async (transaction) => {
    const cert = await transaction.get(certRef);
    if (!cert.exists) return;
    transaction.create(certRef.collection("scans").doc(), {
      at: FieldValue.serverTimestamp(),
      source: options.source,
      result: options.result,
      ...(options.country ? { country: options.country.slice(0, 2) } : {}),
      ua: browserFamily(options.userAgent),
      ipHash: options.ipHash,
    });
    transaction.update(certRef, {
      "stats.scans": FieldValue.increment(1),
      "stats.lastScannedAt": FieldValue.serverTimestamp(),
    });
  });
}
