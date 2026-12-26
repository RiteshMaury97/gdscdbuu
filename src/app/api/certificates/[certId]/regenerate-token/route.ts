import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { verifyRequestUser, getAdminFirestore } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { serverEnv } from "@/lib/env";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ certId: string }> },
) {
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
  try {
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
