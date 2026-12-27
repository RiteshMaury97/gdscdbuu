import { NextResponse } from "next/server";
import {
  activeSessionCookieName,
  verifySessionCookie,
} from "@/lib/auth/server";
import { recordCentralActivity } from "@/lib/identity.server";
import {
  currentSessionRuntime,
  revokeAllRedisSessions,
} from "@/lib/sso/sessions.server";

export const runtime = "nodejs";
export async function POST(request: Request) {
  const config = currentSessionRuntime();
  const name = activeSessionCookieName();
  const raw = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  const token = await verifySessionCookie(
    raw,
  );
  let ok = config.backend !== "redis";
  if (config.backend === "redis" && token) {
    try {
      await revokeAllRedisSessions(token.uid);
      ok = true;
    } catch {
      ok = false;
    }
  }
  if (ok && token) {
    try {
      await recordCentralActivity({
        uid: token.uid,
        platform: config.platform === "awsSbgl" ? "awsSbgl" : "gdg",
        website: new URL(request.url).host,
        type: "SSO_GLOBAL_LOGOUT",
        description:
          "All active platform sessions for the identity were revoked.",
        targetMemberUid: token.uid,
        success: true,
      });
    } catch {
      /* Session revocation remains authoritative if audit storage is unavailable. */
    }
  }
  const response = NextResponse.json(
    ok ? { ok: true } : { error: "Global session revocation is unavailable." },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(name, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
