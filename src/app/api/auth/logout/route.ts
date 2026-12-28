import { NextResponse } from "next/server";
import {
  getSessionCookieHash,
  getAdminFirestore,
  revokeManagedSession,
  verifySessionCookie,
  activeSessionCookieName,
} from "@/lib/auth/server";
import { globalIdentityPath } from "@/lib/firestore-paths";
import { recordCentralActivity } from "@/lib/identity.server";
import {
  currentSessionRuntime,
  revokeRedisSession,
} from "@/lib/sso/sessions.server";
import { hasSameOrigin } from "@/lib/request-security";

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  const runtime = currentSessionRuntime();
  const cookieName = activeSessionCookieName();
  const rawCookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);
  const token = await verifySessionCookie(rawCookie);
  let revoked = true;
  if (runtime.backend === "redis" && rawCookie) {
    try {
      await revokeRedisSession(rawCookie);
    } catch {
      revoked = false;
    }
  }
  if (runtime.backend === "firebase" && token && rawCookie) {
    try {
      await revokeManagedSession(
        token.uid,
        runtime.platform,
        getSessionCookieHash(rawCookie),
      );
    } catch {
      revoked = false;
    }
  }
  if (token) {
    try {
      const identity = await getAdminFirestore()
        .doc(globalIdentityPath(token.uid))
        .get();
      await recordCentralActivity({
        uid: token.uid,
        memberName: String(
          identity.data()?.displayName ?? token.name ?? "Member",
        ),
        memberEmail: String(identity.data()?.email ?? token.email ?? ""),
        platform: runtime.platform === "awsSbgl" ? "awsSbgl" : "gdg",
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
  const response = NextResponse.json(
    revoked
      ? { ok: true }
      : { error: "Session revocation is unavailable; try again." },
    { status: revoked ? 200 : 503 },
  );
  response.cookies.set(cookieName, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
