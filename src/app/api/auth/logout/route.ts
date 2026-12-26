import { NextResponse } from "next/server";
import {
  getAdminFirestore,
  SESSION_COOKIE,
  verifySessionCookie,
} from "@/lib/auth/server";
import { globalIdentityPath } from "@/lib/firestore-paths";
import { recordCentralActivity } from "@/lib/identity.server";

export async function POST(request: Request) {
  const rawCookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  const token = await verifySessionCookie(
    rawCookie ? decodeURIComponent(rawCookie) : undefined,
  );
  if (token) {
    try {
      const identity = await getAdminFirestore()
        .doc(globalIdentityPath(token.uid))
        .get();
      await recordCentralActivity({
        uid: token.uid,
        memberName: String(identity.data()?.displayName ?? token.name ?? "Member"),
        memberEmail: String(identity.data()?.email ?? token.email ?? ""),
        platform: "gdg",
        website: new URL(request.url).host,
        type: "LOGOUT",
        description: "Signed out of the GDG on Campus DBUU portal.",
        correlationId: request.headers.get("x-request-id")?.slice(0, 128),
        success: true,
      });
    } catch {
      // Logout still clears the local session when activity logging is unavailable.
    }
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
