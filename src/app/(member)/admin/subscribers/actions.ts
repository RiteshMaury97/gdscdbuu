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
  const db = getAdminFirestore();
  const refs = valid.map((row) =>
    db.collection("platforms/gdg/subscribers").doc(hashEmail(row.email)),
  );
  const existing = refs.length ? await db.getAll(...refs) : [];
  const ready = valid.filter((_, index) => !existing[index]?.exists);
  duplicate += valid.length - ready.length;
  let imported = 0;
  for (const row of ready) {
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

export type EmailTemplateInput = {
  name: string;
  subject: string;
  heading: string;
  body: string;
  buttonText: string;
  buttonLink: string;
  headerColor: string;
};

export async function saveEmailTemplate(input: EmailTemplateInput) {
  const actor = await staff();
  const name = input.name.trim().slice(0, 80);
  const subject = input.subject.trim().slice(0, 180);
  const heading = input.heading.trim().slice(0, 120);
  const body = input.body.trim().slice(0, 5000);
  const buttonText = input.buttonText.trim().slice(0, 60);
  const buttonLink = input.buttonLink.trim().slice(0, 2048);
  const headerColor = input.headerColor;
  if (!name || !subject || !heading || !body || !buttonText)
    throw new Error("Complete the template name, subject, heading, message and button text.");
  if (!/^#[\da-f]{6}$/i.test(headerColor))
    throw new Error("Choose a valid header colour.");
  if (buttonLink) {
    let url: URL;
    try {
      url = new URL(buttonLink);
    } catch {
      throw new Error("Enter a valid button link.");
    }
    if (url.protocol !== "https:")
      throw new Error("Button links must use HTTPS.");
  }
  const ref = await getAdminFirestore()
    .collection("platforms/gdg/mailTemplates")
    .add({
      ...{ name, subject, heading, body, buttonText, buttonLink, headerColor },
      createdAt: FieldValue.serverTimestamp(),
      createdBy: actor.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });
  return { id: ref.id, name, subject, heading, body, buttonText, buttonLink, headerColor };
}
