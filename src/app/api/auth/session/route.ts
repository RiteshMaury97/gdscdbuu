import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import {
  createSessionCookie,
  getAdminFirestore,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { recordCentralActivity, syncGlobalIdentity } from "@/lib/identity.server";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token)
    return NextResponse.json(
      { error: "Sign in is required." },
      { status: 401 },
    );
  try {
    const db = getAdminFirestore();
    const decoded = await getAuth().verifyIdToken(token);
    const profile = await db
      .doc(`platforms/gdg/users/${decoded.uid}`)
      .get();
    const accessRef = db.doc(`platforms/gdg/userAccess/${decoded.uid}`);
    const access = await accessRef.get();
    if (!profile.exists && !isSuperadmin(decoded.uid)) {
      return NextResponse.json(
        {
          error:
            "No GDG DBUU account was found. Please create an account first, then log in.",
        },
        { status: 403 },
      );
    }
    if (
      profile.data()?.status === "suspended" ||
      access.data()?.organizations?.gdg?.status === "suspended"
    ) {
      return NextResponse.json(
        { error: "This account is suspended." },
        { status: 403 },
      );
    }
    const profileData = profile.data();
    if (!access.exists && profile.exists) {
      await accessRef.create({
        uid: decoded.uid,
        status: "active",
        organizations: {
          gdg: {
            role: profileData?.role ?? "member",
            status: profileData?.status ?? "active",
          },
        },
        updatedAt: profileData?.updatedAt ?? new Date(),
      });
    }
    const hasProfilePhoto =
      (typeof profileData?.photoURL === "string" &&
        profileData.photoURL.trim().length > 0) ||
      (typeof profileData?.photo?.url === "string" &&
        profileData.photo.url.trim().length > 0);
    if (profile.exists && !hasProfilePhoto && decoded.picture) {
      await profile.ref.update({ photoURL: decoded.picture });
    }
    const cookie = await createSessionCookie(token);
    const name = String(
      profileData?.displayName ?? decoded.name ?? "Member",
    ).slice(0, 100);
    const email = String(profileData?.email ?? decoded.email ?? "").slice(0, 254);
    const photoURL = String(profileData?.photo?.url ?? profileData?.photoURL ?? decoded.picture ?? "").slice(0, 2048);
    try {
      await syncGlobalIdentity({
        uid: decoded.uid,
        email,
        displayName: name,
        photoURL,
        emailVerified: decoded.email_verified === true,
      });
      await recordCentralActivity({
        uid: decoded.uid,
        memberName: name,
        memberEmail: email,
        platform: "gdg",
        website: new URL(request.url).host,
        type: "LOGIN",
        description: "Signed in to the GDG on Campus DBUU portal.",
        correlationId: request.headers.get("x-request-id")?.slice(0, 128),
        success: true,
      });
    } catch {
      return NextResponse.json(
        { error: "Could not finish preparing your account session." },
        { status: 503 },
      );
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE / 1000,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Could not create a sign-in session." },
      { status: 401 },
    );
  }
}
