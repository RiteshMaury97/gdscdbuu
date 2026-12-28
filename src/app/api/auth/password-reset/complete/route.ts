import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import { gdgPaths } from "@/lib/firestore-paths";
import { hashToken, verifyMailToken } from "@/lib/mail/tokens";
import { completePasswordReset } from "@/lib/password-reset-completion";
import { currentSessionRuntime } from "@/lib/sso/sessions.server";
import { revokeAllManagedSessions } from "@/lib/auth/server";
import { sendMail } from "@/lib/mail/send";
import { readJsonBody } from "@/lib/request-security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const parsed = await readJsonBody(request, 4096);
  if (
    !parsed.ok ||
    !parsed.value ||
    typeof parsed.value !== "object" ||
    Array.isArray(parsed.value)
  ) {
    return NextResponse.json(
      { error: "The reset link or password is invalid." },
      { status: parsed.ok ? 400 : parsed.status },
    );
  }
  const body = parsed.value as Record<string, unknown>;
  if (Object.keys(body).some((key) => key !== "token" && key !== "password"))
    return NextResponse.json(
      { error: "The reset link or password is invalid." },
      { status: 400 },
    );
  const token = typeof body.token === "string" ? body.token : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < 6 || password.length > 128)
    return NextResponse.json(
      { error: "Choose a password between 6 and 128 characters." },
      { status: 400 },
    );
  const payload = verifyMailToken(token, "password-reset");
  if (!payload)
    return NextResponse.json(
      { error: "This reset link is invalid or expired. Request a new one." },
      { status: 400 },
    );

  try {
    const db = getAdminFirestore();
    const tokenRef = db.doc(gdgPaths.passwordResetToken(hashToken(token)));
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(tokenRef);
      const record = snap.data();
      if (
        !record ||
        record.used ||
        record.emailHash !== payload.emailHash ||
        record.expiresAt?.toMillis?.() <= Date.now()
      )
        return null;
      tx.update(tokenRef, { used: true, usedAt: Timestamp.now() });
      return String(record.uid);
    });
    if (!result)
      return NextResponse.json(
        { error: "This reset link is invalid or expired. Request a new one." },
        { status: 400 },
      );

    const runtime = currentSessionRuntime();
    await completePasswordReset(result, password, {
      updatePassword: async (uid, newPassword) => {
        await getAuth().updateUser(uid, { password: newPassword });
      },
      revokeSessions: async (uid) => {
        await revokeAllManagedSessions(uid, runtime.platform);
      },
    });
    const account = await getAuth().getUser(result);
    if (account.email)
      await sendMail({
        to: account.email,
        subject: "Your GDG DBUU password was changed",
        text: "The password for your GDG on Campus DBUU account was changed. If you did not make this change, reset your password again and contact the chapter team.",
        html: "<p>The password for your GDG on Campus DBUU account was changed.</p><p>If you did not make this change, reset your password again and contact the chapter team.</p>",
      }).catch(() => undefined);
    return NextResponse.json({
      message: "Your password has been updated. You can now log in.",
    });
  } catch (error) {
    console.error("Password reset completion failed", error);
    return NextResponse.json(
      {
        error:
          "We could not update your password. Request a new reset link and try again.",
      },
      { status: 500 },
    );
  }
}
