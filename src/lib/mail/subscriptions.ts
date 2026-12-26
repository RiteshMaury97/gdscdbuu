import "server-only";
import { timingSafeEqual } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import { clientEnv } from "@/lib/env";
import {
  createMailToken,
  hashEmail,
  hashToken,
  normalizeEmail,
  verifyMailToken,
} from "./tokens";
import { confirmationTemplate, welcomeTemplate } from "./templates";
import { sendMail } from "./send";

const site = () => clientEnv.siteUrl.replace(/\/$/, "");
const validEmail = (email: string) =>
  email.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
export async function checkPublicRateLimit(
  ip: string,
  action: string,
  max: number,
  windowMs: number,
) {
  const db = getAdminFirestore();
  const key = hashEmail(`${action}:${ip || "unknown"}`);
  const ref = db.collection("platforms/gdg/newsletterRateLimits").doc(key);
  const now = Date.now();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const values = Array.isArray(snap.data()?.hits)
      ? (snap.data()!.hits as number[]).filter((time) => time > now - windowMs)
      : [];
    if (values.length >= max)
      throw new Error("Too many requests. Please wait a while and try again.");
    tx.set(ref, {
      hits: [...values, now],
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}
function signedUrl(path: string, token: string) {
  return `${site()}${path}?token=${encodeURIComponent(token)}`;
}
function createLinks(emailHash: string) {
  const token = createMailToken(
    "unsubscribe",
    emailHash,
    3650 * 24 * 60 * 60 * 1000,
  ).token;
  return {
    url: signedUrl("/newsletter/unsubscribe", token),
    oneClickUrl: signedUrl("/api/newsletter/unsubscribe", token),
    token,
  };
}
export async function requestSubscription(
  rawEmail: string,
  name = "",
  source: "website" | "member" | "import" | "manual" = "website",
  uid?: string,
  ip = "",
) {
  const email = normalizeEmail(rawEmail);
  if (!validEmail(email)) throw new Error("Enter a valid email address.");
  const db = getAdminFirestore();
  const emailHash = hashEmail(email);
  const ref = db.collection("platforms/gdg/subscribers").doc(emailHash);
  const token = createMailToken(
    "confirm",
    emailHash,
    48 * 60 * 60 * 1000,
  ).token;
  const cutoff = Date.now() - 10 * 60 * 1000;
  const decision = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data();
    if (data?.status === "active" || data?.status === "bounced")
      return "no_send" as const;
    if (data?.status === "pending") {
      const lastSent = data.confirmSentAt?.toDate?.().getTime?.() ?? 0;
      if (lastSent > cutoff) return "cooldown" as const;
    }
    const ipHash = ip ? hashEmail(ip) : undefined;
    tx.set(
      ref,
      {
        email,
        ...(name ? { name } : {}),
        ...(uid ? { uid } : {}),
        status: "pending",
        source: data?.source ?? source,
        consent: data?.consent ?? {
          at: FieldValue.serverTimestamp(),
          ...(ipHash ? { ipHash } : {}),
          method: "double_opt_in",
        },
        confirmTokenHash: hashToken(token),
        confirmExpiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        confirmSentAt: FieldValue.serverTimestamp(),
        createdAt: data?.createdAt ?? FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return "send" as const;
  });
  if (decision === "send") {
    const unsubscribe = createLinks(emailHash).url;
    const confirmUrl = signedUrl("/newsletter/confirm", token);
    const message = confirmationTemplate(name, confirmUrl, unsubscribe);
    await sendMail({
      to: email,
      subject: "Confirm your GDG DBUU newsletter subscription",
      headers: {
        "List-Unsubscribe": `<${createLinks(emailHash).oneClickUrl}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
      ...message,
    });
  }
  return decision === "cooldown"
    ? "Check your inbox for the confirmation email."
    : "Check your inbox for a confirmation link.";
}
function equalHash(left: string, right: string) {
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}
export async function confirmSubscription(token: string) {
  const payload = verifyMailToken(token, "confirm");
  if (!payload)
    return {
      ok: false,
      message: "This confirmation link is invalid or expired.",
    };
  const db = getAdminFirestore();
  const ref = db
    .collection("platforms/gdg/subscribers")
    .doc(payload.emailHash);
  let subscriber: FirebaseFirestore.DocumentData | undefined;
  const confirmed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const data = snap.data()!;
    subscriber = data;
    if (
      data.status !== "pending" ||
      !data.confirmTokenHash ||
      !equalHash(data.confirmTokenHash, hashToken(token))
    )
      return false;
    const expires = data.confirmExpiresAt?.toDate?.().getTime?.() ?? 0;
    if (expires < Date.now()) return false;
    tx.update(ref, {
      status: "active",
      confirmedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      confirmTokenHash: FieldValue.delete(),
      confirmExpiresAt: FieldValue.delete(),
    });
    if (data.uid)
      tx.set(
        db.collection("platforms/gdg/users").doc(String(data.uid)),
        { newsletter: true, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
    return true;
  });
  if (!confirmed)
    return {
      ok: false,
      message: "This confirmation link has already been used or expired.",
    };
  const unsubscribe = createLinks(payload.emailHash).url;
  const oneClickUnsubscribe = createLinks(payload.emailHash).oneClickUrl;
  const welcome = welcomeTemplate(String(subscriber?.name ?? ""), unsubscribe);
  try {
    await sendMail({
      to: String(subscriber?.email),
      subject: "Welcome to GDG on Campus DBUU",
      headers: {
        "List-Unsubscribe": `<${oneClickUnsubscribe}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
      ...welcome,
    });
  } catch {
    /* The subscription stays confirmed if the welcome message cannot be delivered. */
  }
  return {
    ok: true,
    message: "Your subscription is confirmed. Welcome to the community!",
  };
}
export async function unsubscribeWithToken(token: string, reason = "") {
  const payload = verifyMailToken(token, "unsubscribe");
  if (!payload)
    return {
      ok: false,
      message: "This unsubscribe link is invalid or expired.",
    };
  const db = getAdminFirestore();
  const ref = db
    .collection("platforms/gdg/subscribers")
    .doc(payload.emailHash);
  let uid = "";
  const changed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return true;
    const data = snap.data()!;
    uid = String(data.uid ?? "");
    if (data.status === "unsubscribed") return true;
    tx.update(ref, {
      status: "unsubscribed",
      unsubscribedAt: FieldValue.serverTimestamp(),
      unsubscribeReason: reason.slice(0, 120),
      confirmTokenHash: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (uid)
      tx.set(
        db.collection("platforms/gdg/users").doc(uid),
        { newsletter: false, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
    return true;
  });
  return {
    ok: changed,
    message: "You’ve been unsubscribed. You can resubscribe any time.",
  };
}
export async function setMemberSubscription(
  email: string,
  uid: string,
  active: boolean,
  ip = "",
) {
  const normalized = normalizeEmail(email);
  const emailHash = hashEmail(normalized);
  const db = getAdminFirestore();
  const ref = db.collection("platforms/gdg/subscribers").doc(emailHash);
  if (!active) {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists)
        tx.update(ref, {
          status: "unsubscribed",
          unsubscribedAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      tx.set(
        db.collection("platforms/gdg/users").doc(uid),
        { newsletter: false, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
    });
    return "You’re unsubscribed from the newsletter.";
  }
  return requestSubscription(normalized, "", "member", uid, ip);
}

export async function removeMemberSubscriber(email: string, uid: string) {
  const db = getAdminFirestore();
  const ref = db
    .collection("platforms/gdg/subscribers")
    .doc(hashEmail(email));
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists && snap.data()?.uid === uid) tx.delete(ref);
  });
}
