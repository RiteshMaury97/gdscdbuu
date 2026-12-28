import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { verifyRequestUser, getAdminFirestore } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { serverEnv } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit.server";
import { hasSameOrigin, requestIdentity } from "@/lib/request-security";
import {
  hasSecondFactor,
  isRecentAuthentication,
} from "@/lib/auth/security-policy";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ certId: string }> },
) {
  if (!hasSameOrigin(_request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  const user = await verifyRequestUser(_request);
  if (!user)
    return NextResponse.json(
      { error: "Sign in to manage certificate QR links." },
      { status: 401 },
    );
  const db = getAdminFirestore();
  const roleDoc = await db.doc(`platforms/gdg/userAccess/${user.uid}`).get();
  const role = isSuperadmin(user.uid)
    ? "admin"
    : String(roleDoc.data()?.organizations?.gdg?.role ?? "member");
  if (role !== "admin" && role !== "lead")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (
    !isRecentAuthentication(user.auth_time) ||
    !hasSecondFactor(user.firebase?.sign_in_second_factor)
  )
    return NextResponse.json(
      {
        error: "Recent sign-in with MFA is required to rotate this token.",
        stepUpUrl: "/settings/security?stepUp=required",
      },
      { status: 403 },
    );
  try {
    const [uidAllowed, ipAllowed] = await Promise.all([
      checkRateLimit({
        prefix: "gdg:v1:certificate-token-uid",
        identifier: user.uid,
        maximum: 5,
        windowMs: 60 * 60_000,
        algorithm: "sliding",
      }),
      checkRateLimit({
        prefix: "gdg:v1:certificate-token-ip",
        identifier: requestIdentity(_request),
        maximum: 15,
        windowMs: 60 * 60_000,
        algorithm: "sliding",
      }),
    ]);
    if (!uidAllowed || !ipAllowed)
      return NextResponse.json(
        { error: "Too many certificate token changes. Try again later." },
        { status: 429, headers: { "Retry-After": "3600" } },
      );
    const siteUrl = serverEnv("NEXT_PUBLIC_SITE_URL");
    if (!siteUrl)
      return NextResponse.json(
        {
          error:
            "Set NEXT_PUBLIC_SITE_URL before regenerating certificate QR links.",
        },
        { status: 503 },
      );
    const parsedSiteUrl = new URL(siteUrl);
    if (
      (parsedSiteUrl.protocol !== "https:" &&
        parsedSiteUrl.hostname !== "localhost") ||
      (serverEnv("NODE_ENV") === "production" &&
        parsedSiteUrl.hostname === "localhost")
    ) {
      return NextResponse.json(
        { error: "NEXT_PUBLIC_SITE_URL must be the canonical HTTPS site URL." },
        { status: 503 },
      );
    }
    const origin = parsedSiteUrl.origin;
    const { certId } = await params;
    if (!/^[A-Za-z0-9-]{1,100}$/.test(certId))
      return NextResponse.json(
        { error: "Invalid certificate ID." },
        { status: 400 },
      );
    const ref = db.doc(`platforms/gdg/certificates/${certId}`);
    const snapshot = await ref.get();
    if (!snapshot.exists)
      return NextResponse.json(
        { error: "Certificate not found." },
        { status: 404 },
      );
    const token = randomBytes(24).toString("base64url");
    await ref.update({ token });
    return NextResponse.json({
      verifyUrl: `${origin}/verify/${encodeURIComponent(certId)}?k=${encodeURIComponent(token)}`,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not regenerate the verification token." },
      { status: 500 },
    );
  }
}
