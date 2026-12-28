import { getAuth } from "firebase-admin/auth";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import { gdgPaths } from "@/lib/firestore-paths";
import { checkRateLimit } from "@/lib/rate-limit.server";
import { clientEnv } from "@/lib/env";
import { createMailToken, hashEmail, hashToken } from "@/lib/mail/tokens";
import { sendMail } from "@/lib/mail/send";
import { requestIdentity } from "@/lib/request-security";
import {
  handlePasswordResetRequest,
  type PasswordResetFailureStage,
} from "@/lib/password-reset-request";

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
  return handlePasswordResetRequest(request, {
    requesterIdentity: requestIdentity,
    checkRequesterLimit: (identity) =>
      checkRateLimit({
        prefix: "gdg:v1:password-reset-requester-rate-limit",
        identifier: identity,
        maximum: 10,
        windowMs: 10 * 60_000,
        algorithm: "sliding",
      }),
    hashEmail,
    checkEmailLimit: (emailHash) =>
      checkRateLimit({
        prefix: "gdg:v1:password-reset-rate-limit",
        identifier: emailHash,
        maximum: 1,
        windowMs: 60_000,
      }),
    findAccount: async (email) => {
      // Consuming the one-time link proves email ownership. This also lets
      // Google-only members set an email/password credential for the first time.
      const user = await getAuth().getUserByEmail(email);
      return { uid: user.uid };
    },
    deliverResetLink: async (user, email) => {
      const emailHash = hashEmail(email);
      const db = getAdminFirestore();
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
    },
    onFailure: (stage: PasswordResetFailureStage) => {
      console.error("Password reset request failed", { stage });
    },
  });
}
