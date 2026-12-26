import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import { gdgPaths } from "@/lib/firestore-paths";
import { clientEnv } from "@/lib/env";
import {
  createMailToken,
  hashEmail,
  hashToken,
  normalizeEmail,
} from "@/lib/mail/tokens";
import { sendMail } from "@/lib/mail/send";

export const runtime = "nodejs";
const lifetimeMs = 30 * 60 * 1000;

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );
}

export async function POST(request: Request) {
  let email = "";
  try {
    const body = await request.json();
    email = normalizeEmail(typeof body.email === "string" ? body.email : "");
  } catch {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  }
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 320)
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );

  const generic = {
    message:
      "If an account uses this email, we will email a link to set or reset its password.",
  };
  try {
    const db = getAdminFirestore();
    const user = await getAuth()
      .getUserByEmail(email)
      .catch(() => null);
    // Email ownership is proved by consuming the one-time link. This also lets
    // Google-only members set an email/password credential for the first time.
    if (!user)
      return NextResponse.json(
        {
          error:
            "No account was found for this email. Please create an account first.",
        },
        { status: 404 },
      );

    const emailHash = hashEmail(email);
    const rateRef = db.doc(gdgPaths.passwordResetRate(emailHash));
    const allowed = await db.runTransaction(async (tx) => {
      const snap = await tx.get(rateRef);
      const previous = snap.data()?.lastRequestedAt?.toMillis?.() ?? 0;
      if (Date.now() - previous < 60_000) return false;
      tx.set(rateRef, {
        lastRequestedAt: Timestamp.now(),
        expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60_000),
      });
      return true;
    });
    if (!allowed)
      return NextResponse.json(
        {
          error:
            "A reset link was requested recently. Please wait a minute before trying again.",
        },
        { status: 429 },
      );

    const { token, payload } = createMailToken(
      "password-reset",
      emailHash,
      lifetimeMs,
    );
    const tokenHash = hashToken(token);
    await db.doc(gdgPaths.passwordResetToken(tokenHash)).set({
      uid: user.uid,
      emailHash,
      expiresAt: Timestamp.fromMillis(payload.exp),
      used: false,
      createdAt: FieldValue.serverTimestamp(),
    });
    const url = `${clientEnv.siteUrl.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
    const safeUrl = escapeHtml(url);
    await sendMail({
      to: email,
      subject: "Reset your GDG DBUU password",
      text: `We received a request to reset your GDG DBUU password. Use this link within 30 minutes: ${url}\n\nIf you did not request this, you can ignore this email.`,
      html: `<p>We received a request to reset your GDG DBUU password.</p><p><a href="${safeUrl}">Choose a new password</a></p><p>This link expires in 30 minutes. If you did not request this, you can ignore this email.</p>`,
    });
    return NextResponse.json(generic);
  } catch (error) {
    console.error("Password reset request failed", error);
    return NextResponse.json(
      {
        error:
          "We could not send a reset link right now. Please try again later.",
      },
      { status: 503 },
    );
  }
}
