import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/auth/server";
import { recordCentralActivity } from "@/lib/identity.server";
import { serverEnv } from "@/lib/env";
import {
  currentSessionRuntime,
  createRedisSession,
  sessionCookieName,
} from "@/lib/sso/sessions.server";
import {
  consumeOAuthState,
  checkSsoRateLimit,
} from "@/lib/sso/transactions.server";
import { hashOpaqueValue, verifyClientIdToken } from "@/lib/sso/protocol";
import { requestIdentity } from "@/lib/request-security";
import { describeSessionDevice } from "@/lib/sso/session-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = currentSessionRuntime();
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const cookies = request.headers.get("cookie") ?? "";
  const stateCookie = cookies
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("sso_state="))
    ?.slice("sso_state=".length);
  const clear = () => {
    const response = NextResponse.redirect(
      new URL("/login?error=sso", request.url),
    );
    response.cookies.set("sso_state", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/sso/callback",
      maxAge: 0,
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  };
  if (
    config.backend !== "redis" ||
    config.platform === "broker" ||
    !state ||
    !code ||
    !stateCookie ||
    stateCookie !== state
  )
    return clear();
  try {
    const stateRecord = await consumeOAuthState(state);
    if (!stateRecord) return clear();
    const clientId = serverEnv("AUTH_CLIENT_ID") ?? "";
    const clientSecret = serverEnv("AUTH_CLIENT_SECRET") ?? "";
    const brokerUrl = serverEnv("AUTH_BROKER_URL") ?? "";
    const redirectUri = serverEnv("AUTH_REDIRECT_URI") ?? "";
    if (
      !clientId ||
      !clientSecret ||
      !brokerUrl ||
      redirectUri !== stateRecord.redirectUri
    )
      return clear();
    if (
      !(await checkSsoRateLimit(
        hashOpaqueValue(
          `callback:${clientId}:${requestIdentity(request)}`,
        ),
        60,
      ))
    )
      return clear();
    const tokenResponse = await fetch(new URL("/api/sso/token", brokerUrl), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
        code_verifier: stateRecord.verifier,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!tokenResponse.ok) return clear();
    const tokenPayload: unknown = await tokenResponse.json();
    if (!tokenPayload || typeof tokenPayload !== "object") return clear();
    const payload = tokenPayload as Record<string, unknown>;
    if (typeof payload.id_token !== "string") return clear();
    const claims = verifyClientIdToken(payload.id_token, clientSecret, {
      issuer: serverEnv("AUTH_ISSUER") ?? new URL(brokerUrl).origin,
      audience: clientId,
      nonce: stateRecord.nonce,
    });
    if (!claims) return clear();
    const db = getAdminFirestore();
    const [membership, access, identity] = await Promise.all([
      db.doc(`platforms/${config.platform}/users/${claims.sub}`).get(),
      db.doc(`platforms/${config.platform}/userAccess/${claims.sub}`).get(),
      db.doc(`globalUsers/${claims.sub}`).get(),
    ]);
    if (
      !membership.exists ||
      !identity.exists ||
      identity.data()?.status === "suspended" ||
      membership.data()?.status === "suspended" ||
      access.data()?.status === "suspended" ||
      access.data()?.organizations?.[config.platform]?.status === "suspended"
    )
      return clear();
    const session = await createRedisSession(
      claims.sub,
      config.platform,
      claims.amr?.includes("totp") ? "totp" : undefined,
      describeSessionDevice(request.headers.get("user-agent")),
      claims.auth_time ? claims.auth_time * 1000 : Date.now(),
    );
    const response = NextResponse.redirect(
      new URL(stateRecord.nextPath, request.url),
      302,
    );
    response.cookies.set(sessionCookieName(config.platform), session.cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Math.min(config.sessionTtlSeconds, config.maxSessionSeconds),
    });
    response.cookies.set("sso_state", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/sso/callback",
      maxAge: 0,
    });
    response.headers.set("Cache-Control", "no-store");
    await recordCentralActivity({
      uid: claims.sub,
      platform: config.platform,
      website: new URL(request.url).host,
      type: "SSO_SESSION_CREATED",
      description: "A platform session was created after central sign-in.",
      success: true,
    });
    return response;
  } catch {
    return clear();
  }
}
