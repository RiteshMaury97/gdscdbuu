import {
  hashOpaqueValue,
  randomOpaqueValue,
  createPkceChallenge,
} from "@/lib/sso/protocol";
import {
  checkSsoRateLimit,
  storeOAuthState,
} from "@/lib/sso/transactions.server";
import { currentSessionRuntime } from "@/lib/sso/sessions.server";
import { serverEnv } from "@/lib/env";
import { requestIdentity } from "@/lib/request-security";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const allowed = await checkSsoRateLimit(
      hashOpaqueValue(`start:${requestIdentity(request)}`),
      60,
    );
    if (!allowed)
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again shortly." },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    const config = currentSessionRuntime();
    if (config.backend !== "redis" || config.platform === "broker")
      return NextResponse.redirect(new URL("/login", request.url));
    const clientId = serverEnv("AUTH_CLIENT_ID") ?? "";
    const redirectUri = serverEnv("AUTH_REDIRECT_URI") ?? "";
    const brokerUrl = serverEnv("AUTH_BROKER_URL") ?? "";
    if (!clientId || !redirectUri || !brokerUrl)
      return NextResponse.json(
        { error: "Central sign-in is not configured." },
        { status: 503 },
      );
    const broker = new URL(brokerUrl);
    if (
      broker.protocol !== "https:" &&
      !(
        broker.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(broker.hostname)
      )
    )
      return NextResponse.json(
        { error: "Central sign-in configuration is invalid." },
        { status: 503 },
      );
    const requestUrl = new URL(request.url);
    const nextParam = requestUrl.searchParams.get("next") ?? "/dashboard";
    const nextPath =
      nextParam.startsWith("/") &&
      !nextParam.startsWith("//") &&
      !nextParam.includes("\\")
        ? nextParam.slice(0, 1024)
        : "/dashboard";
    const state = randomOpaqueValue();
    const nonce = randomOpaqueValue();
    const verifier = randomOpaqueValue(48);
    const challenge = createPkceChallenge(verifier);
    await storeOAuthState(
      state,
      { verifier, nonce, redirectUri, nextPath, createdAt: Date.now() },
      300,
    );
    const authorize = new URL("/auth/authorize", broker);
    authorize.searchParams.set("response_type", "code");
    authorize.searchParams.set("client_id", clientId);
    authorize.searchParams.set("redirect_uri", redirectUri);
    authorize.searchParams.set("scope", "openid profile email");
    authorize.searchParams.set("state", state);
    authorize.searchParams.set("nonce", nonce);
    authorize.searchParams.set("code_challenge", challenge);
    authorize.searchParams.set("code_challenge_method", "S256");
    const response = NextResponse.redirect(authorize, 302);
    response.cookies.set("sso_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/sso/callback",
      maxAge: 300,
    });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json(
      { error: "Central sign-in could not be started." },
      { status: 503 },
    );
  }
}
