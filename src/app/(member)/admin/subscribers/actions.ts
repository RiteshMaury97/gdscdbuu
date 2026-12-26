"use server";

import { FieldValue } from "firebase-admin/firestore";
import { requireRole, getAdminFirestore } from "@/lib/auth/server";
import { hashEmail, normalizeEmail } from "@/lib/mail/tokens";
import { requestSubscription } from "@/lib/mail/subscriptions";

async function staff() {
  const user = await requireRole(["admin", "lead"]);
  if (!user) throw new Error("You do not have access to manage subscribers.");
  return user;
}

export async function changeSubscriberStatus(
  id: string,
  status: "active" | "unsubscribed",
) {
  await staff();
  const db = getAdminFirestore();
  await db
    .collection("platforms/gdg/subscribers")
    .doc(id)
    .update({
      status,
      updatedAt: FieldValue.serverTimestamp(),
      ...(status === "unsubscribed"
        ? { unsubscribedAt: FieldValue.serverTimestamp() }
        : { confirmedAt: FieldValue.serverTimestamp() }),
    });
}

export async function deleteSubscriber(id: string) {
  await staff();
  await getAdminFirestore()
    .collection("platforms/gdg/subscribers")
    .doc(id)
    .delete();
}

export async function addSubscriber(
  emailInput: string,
  nameInput: string,
  consent: boolean,
) {
  await staff();
  const email = normalizeEmail(emailInput);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320)
    throw new Error("Enter a valid email address.");
  const ref = getAdminFirestore()
    .collection("platforms/gdg/subscribers")
    .doc(hashEmail(email));
  if ((await ref.get()).exists) return { status: "duplicate" as const };
  if (consent) {
    await ref.set({
      email,
      name: nameInput.slice(0, 80),
      status: "active",
      source: "manual",
      consent: { at: FieldValue.serverTimestamp(), method: "admin" },
      confirmedAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } else {
    await requestSubscription(email, nameInput.slice(0, 80), "manual");
  }
  return { status: consent ? ("active" as const) : ("pending" as const) };
}

export async function importSubscribers(
  rows: { email: string; name: string }[],
) {
  await staff();
  const valid: { email: string; name: string }[] = [];
  const seen = new Set<string>();
  let invalid = 0;
  let duplicate = 0;
  for (const row of rows.slice(0, 500)) {
    const email = normalizeEmail(row.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) {
      invalid++;
      continue;
    }
    const hash = hashEmail(email);
    if (seen.has(hash)) {
      duplicate++;
      continue;
    }
    seen.add(hash);
    valid.push({ email, name: String(row.name ?? "").slice(0, 80) });
  }
  let imported = 0;
  for (const row of valid) {
    try {
      await requestSubscription(row.email, row.name, "import");
      imported++;
    } catch {
      // Quota or SMTP failures leave the record pending only when its transaction succeeded.
      throw new Error(
        `Import paused at ${imported} rows. Mail limit or SMTP delivery failed; retry after resolving it.`,
      );
    }
  }
  return { imported, invalid, duplicate };
}
