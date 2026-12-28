import { NextResponse } from "next/server";
import {
  activeSessionCookieName,
  getSessionCookieHash,
  listManagedSessions,
  revokeAllManagedSessions,
  revokeManagedSession,
  verifyRequestUser,
} from "@/lib/auth/server";
import { currentSessionRuntime } from "@/lib/sso/sessions.server";
import { hasSameOrigin } from "@/lib/request-security";

function sessionCookie(request: Request) {
  const name = activeSessionCookieName();
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

function clearedSessionResponse(body: Record<string, unknown>) {
  const response = NextResponse.json(body, {
    headers: { "Cache-Control": "private, no-store" },
  });
  response.cookies.set(activeSessionCookieName(), "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await verifyRequestUser(request);
    if (!user)
      return NextResponse.json(
        { error: "Sign in is required." },
        { status: 401 },
      );
    const config = currentSessionRuntime();
    const cookie = sessionCookie(request);
    const sessions = await listManagedSessions(
      user.uid,
      config.platform,
      cookie ? getSessionCookieHash(cookie) : "",
    );
    return NextResponse.json(
      {
        sessions,
        limit: 100,
        canRevokeIndividual: true,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Session information is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  const user = await verifyRequestUser(request);
  if (!user)
    return NextResponse.json(
      { error: "Sign in is required." },
      { status: 401 },
    );
  const reader = request.body?.getReader();
  if (!reader)
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > 2048) {
      await reader.cancel();
      return NextResponse.json(
        { error: "Request is too large." },
        { status: 413 },
      );
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const body: unknown = (() => {
    try {
      return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    } catch {
      return null;
    }
  })();
  if (!body || typeof body !== "object" || Array.isArray(body))
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const data = body as Record<string, unknown>;
  if (
    Object.keys(data).some(
      (key) => key !== "revokeAll" && key !== "sessionId",
    ) ||
    (data.revokeAll !== undefined && typeof data.revokeAll !== "boolean")
  )
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const config = currentSessionRuntime();
  const cookie = sessionCookie(request);
  const currentIdHash = cookie ? getSessionCookieHash(cookie) : "";

  try {
    if (data.revokeAll === true) {
      await revokeAllManagedSessions(user.uid, config.platform);
      return clearedSessionResponse({ ok: true, revoked: "all" });
    }
    if (
      typeof data.sessionId !== "string" ||
      !/^[a-f0-9]{64}$/.test(data.sessionId)
    )
      return NextResponse.json(
        { error: "Choose a valid session." },
        { status: 400 },
      );
    const revoked = await revokeManagedSession(
      user.uid,
      config.platform,
      data.sessionId,
    );
    if (!revoked)
      return NextResponse.json(
        { error: "Session not found or already revoked." },
        { status: 404 },
      );
    if (data.sessionId === currentIdHash)
      return clearedSessionResponse({ ok: true, revoked: "current" });
    return NextResponse.json(
      { ok: true, revoked: "session" },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Session changes are temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
