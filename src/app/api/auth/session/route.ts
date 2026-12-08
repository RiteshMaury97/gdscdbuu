import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import {
  createSessionCookie,
  getAdminFirestore,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";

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
    const profile = await db.doc(`users/${decoded.uid}`).get();
    if (!profile.exists && !isSuperadmin(decoded.uid)) {
      return NextResponse.json(
        {
          error:
            "No GDG DBUU account was found. Please create an account first, then log in.",
        },
        { status: 403 },
      );
    }
    if (profile.data()?.status === "suspended") {
      return NextResponse.json(
        { error: "This account is suspended." },
        { status: 403 },
      );
    }
    const cookie = await createSessionCookie(token);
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
