import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import { getMailTransport } from "./transport";
import { serverEnv } from "@/lib/env";

export type MailFailureKind =
  | "invalid_address"
  | "rate_limited"
  | "auth_failed"
  | "network"
  | "unknown";
export class MailSendError extends Error {
  constructor(
    message: string,
    readonly kind: MailFailureKind,
    readonly hard = false,
  ) {
    super(message);
    this.name = "MailSendError";
  }
}
type MailOptions = {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
  replyTo?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>;
};
function classify(error: unknown): MailSendError {
  const e = error as {
    code?: string;
    responseCode?: number;
    response?: string;
    message?: string;
  };
  const code = Number(e?.responseCode ?? 0);
  const text =
    `${e?.code ?? ""} ${e?.response ?? ""} ${e?.message ?? ""}`.toLowerCase();
  if (/not configured|gmail_user|gmail_app_password/.test(text))
    return new MailSendError(
      "Email delivery is not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD on the server.",
      "unknown",
      true,
    );
  if (code === 535 || /auth|credentials|username and password/.test(text))
    return new MailSendError(
      "Gmail rejected the login. Check the app password and that 2-Step Verification is on.",
      "auth_failed",
      true,
    );
  if (
    code === 550 ||
    code === 551 ||
    code === 553 ||
    /invalid recipient|user unknown|mailbox unavailable|5\.1\.1/.test(text)
  )
    return new MailSendError(
      "The recipient address was rejected by Gmail.",
      "invalid_address",
      true,
    );
  if (
    code === 421 ||
    code === 429 ||
    code === 452 ||
    /rate|quota|too many|temporarily deferred/.test(text)
  )
    return new MailSendError(
      "Gmail is temporarily limiting mail. Try again later.",
      "rate_limited",
    );
  if (/econn|etimedout|enotfound|eai_again|socket|network/.test(text))
    return new MailSendError(
      "Could not connect to Gmail SMTP. Check the server network and try again.",
      "network",
    );
  return new MailSendError(
    "Gmail could not send this email. Check SMTP settings and try again.",
    "unknown",
  );
}
function utcDate() {
  return new Date().toISOString().slice(0, 10);
}
export async function getMailSettings() {
  const snap = await getAdminFirestore()
    .doc("platforms/gdg/mailSettings/default")
    .get();
  return {
    fromName: String(
      snap.data()?.fromName ??
        serverEnv("MAIL_FROM_NAME") ??
        "GDG on Campus DBUU",
    ),
    replyTo: String(snap.data()?.replyTo ?? serverEnv("MAIL_REPLY_TO") ?? ""),
    footerText: String(
      snap.data()?.footerText ??
        "GDG on Campus DBUU · Dev Bhoomi Uttarakhand University",
    ),
    dailyLimit: Math.max(1, Number(snap.data()?.dailyLimit ?? 400)),
    batchSize: Math.min(50, Math.max(1, Number(snap.data()?.batchSize ?? 20))),
    delayMs: Math.max(0, Number(snap.data()?.delayMs ?? 300)),
  };
}
async function reserveQuota() {
  const db = getAdminFirestore();
  const date = utcDate();
  const ref = db.collection("platforms/gdg/mailQuota").doc(date);
  const settings = await getMailSettings();
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const sent = Number(snap.data()?.sent ?? 0);
    if (sent >= settings.dailyLimit)
      throw new MailSendError(
        `Today’s mail limit is reached (${sent}/${settings.dailyLimit}). Sending can resume tomorrow.`,
        "rate_limited",
      );
    tx.set(
      ref,
      {
        sent: sent + 1,
        limit: settings.dailyLimit,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return { ref, settings };
  });
}
async function releaseQuota(ref: FirebaseFirestore.DocumentReference) {
  await getAdminFirestore().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists)
      tx.update(ref, {
        sent: Math.max(0, Number(snap.data()?.sent ?? 1) - 1),
        updatedAt: FieldValue.serverTimestamp(),
      });
  });
}
export async function sendMail(options: MailOptions) {
  if (!/^\S+@\S+\.\S+$/.test(options.to) || options.to.length > 320)
    throw new MailSendError(
      "Enter a valid email address.",
      "invalid_address",
      true,
    );
  const { ref, settings } = await reserveQuota();
  const user = serverEnv("GMAIL_USER")!;
  let last: MailSendError | undefined;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await getMailTransport().sendMail({
        from: { name: settings.fromName, address: user },
        to: options.to,
        replyTo: options.replyTo || settings.replyTo || undefined,
        subject: options.subject,
        html: options.html,
        text: options.text,
        headers: options.headers,
        attachments: options.attachments,
      });
      return { messageId: result.messageId };
    } catch (error) {
      last = error instanceof MailSendError ? error : classify(error);
      if (last.hard || last.kind === "auth_failed" || attempt === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
    }
  }
  await releaseQuota(ref).catch(() => undefined);
  throw last ?? new MailSendError("Mail failed.", "unknown");
}
