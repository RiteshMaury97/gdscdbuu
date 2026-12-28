import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/auth/server";
import { globalIdentityPath } from "@/lib/firestore-paths";
import { recordCentralActivity } from "@/lib/identity.server";
import {
  currentSessionRuntime,
  sessionCookieName,
  verifyRedisSession,
} from "@/lib/sso/sessions.server";
import { getSsoClient } from "@/lib/sso/clients.server";
import {
  hashOpaqueValue,
  isRegisteredRedirectUri,
  randomOpaqueValue,
  validateSsoScopes,
} from "@/lib/sso/protocol";
import { checkSsoRateLimit, storeAuthorizationCode } from "@/lib/sso/transactions.server";
import { requestIdentity } from "@/lib/request-security";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const runtimeConfig = currentSessionRuntime();
  if (runtimeConfig.platform !== "broker" || runtimeConfig.backend !== "redis")
    return NextResponse.json(
      { error: "Authorization broker is not configured." },
      { status: 503 },
    );
  const url = new URL(request.url);
  const params = url.searchParams;
  const clientId = params.get("client_id") ?? "";
  const redirectUri = params.get("redirect_uri") ?? "";
  const state = params.get("state") ?? "";
  const nonce = params.get("nonce") ?? "";
  const challenge = params.get("code_challenge") ?? "";
  const challengeMethod = params.get("code_challenge_method") ?? "";
  const remote = requestIdentity(request);
  const allowed = await checkSsoRateLimit(hashOpaqueValue(`authorize:${clientId}:${remote}`), 60);
  if (!allowed) {
    await recordCentralActivity({ uid: "sso-system", platform: "gdg", website: runtimeConfig.issuer, type: "SSO_RATE_LIMITED", description: "An SSO authorization request exceeded its rate limit.", targetType: "sso_client", targetId: clientId.slice(0, 64), success: false });
    return NextResponse.json({ error: "Too many authorization requests." }, { status: 429 });
  }
  if (
    params.get("response_type") !== "code" ||
    !/^[A-Za-z0-9_-]{40,50}$/.test(state) ||
    !/^[A-Za-z0-9_-]{40,50}$/.test(nonce) ||
    !/^[A-Za-z0-9_-]{43}$/.test(challenge) ||
    challengeMethod !== "S256"
  )
    return NextResponse.json(
      { error: "Authorization request is invalid." },
      { status: 400 },
    );
  const client = await getSsoClient(clientId);
  if (
    !client?.active ||
    !isRegisteredRedirectUri(redirectUri, client.redirectUris)
  ) {
    await recordCentralActivity({ uid: "sso-system", platform: "gdg", website: runtimeConfig.issuer, type: "SSO_INVALID_REDIRECT", description: "An SSO request used an inactive client or unregistered redirect URI.", targetType: "sso_client", targetId: clientId.slice(0, 64), success: false });
    return NextResponse.json(
      { error: "Client or redirect URI is not authorized." },
      { status: 400 },
    );
  }
  const requestedScopes = validateSsoScopes(
    params.get("scope") ?? "openid",
    client.scopes,
  );
  if (!requestedScopes) {
    await recordCentralActivity({ uid: "sso-system", platform: client.platform, website: runtimeConfig.issuer, type: "SSO_AUTH_FAILED", description: "An SSO request asked for unapproved scopes.", targetType: "sso_client", targetId: clientId, success: false });
    return NextResponse.json(
      { error: "Requested scopes are not approved for this client." },
      { status: 400 },
    );
  }
  const cookieName = sessionCookieName("broker");
  const rawCookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);
  const session = rawCookie
    ? await verifyRedisSession(rawCookie, "broker")
    : null;
  if (!session)
    return NextResponse.json(
      {
        error: "Broker sign-in is required.",
        login: `/login?next=${encodeURIComponent(`/api/sso/authorize?${params.toString()}`)}`,
      },
      { status: 401 },
    );

  const membershipRef = getAdminFirestore().doc(
    `platforms/${client.platform}/users/${session.uid}`,
  );
  const accessRef = getAdminFirestore().doc(
    `platforms/${client.platform}/userAccess/${session.uid}`,
  );
  const [membership, access] = await Promise.all([
    membershipRef.get(),
    accessRef.get(),
  ]);
  const membershipData = membership.data() ?? {};
  const accessData = access.data() ?? {};
  const platformAccess = accessData.organizations?.[client.platform];
  if (
    !membership.exists ||
    membershipData.status === "suspended" ||
    accessData.status === "suspended" ||
    platformAccess?.status === "suspended"
  )
    return NextResponse.json(
      { error: "Active membership in the requesting platform is required." },
      { status: 403 },
    );
  const identity = await getAdminFirestore()
    .doc(globalIdentityPath(session.uid))
    .get();
  if (
    !identity.exists ||
    identity.data()?.emailVerified !== true ||
    identity.data()?.status === "suspended"
  )
    return NextResponse.json(
      { error: "Central identity is unavailable." },
      { status: 403 },
    );

  const code = randomOpaqueValue();
  await recordCentralActivity({ uid: session.uid, platform: client.platform, website: runtimeConfig.issuer, type: "SSO_AUTHORIZATION_REQUEST", description: "A registered platform requested central sign-in.", targetType: "sso_client", targetId: clientId, targetMemberUid: session.uid, success: true });
  const ttl = Math.min(runtimeConfig.codeTtlSeconds, 60);
  const now = Date.now();
  await storeAuthorizationCode(
    code,
    {
      uid: session.uid,
      clientId,
      redirectUri,
      codeChallenge: challenge,
      nonce,
      ...(session.secondFactor ? { secondFactor: session.secondFactor } : {}),
      authTime: Math.floor((session.authTime ?? session.createdAt) / 1000),
      scopes: requestedScopes,
      createdAt: now,
      expiresAt: now + ttl * 1000,
    },
    ttl,
  );
  await recordCentralActivity({
    uid: session.uid,
    platform: client.platform,
    website: runtimeConfig.issuer,
    type: "SSO_AUTH_CODE_ISSUED",
    description: "Broker issued a short-lived platform authorization code.",
    targetType: "sso_client",
    targetId: clientId,
    targetMemberUid: session.uid,
    correlationId: request.headers.get("x-request-id")?.slice(0, 128),
    success: true,
  });
  const callback = new URL(redirectUri);
  callback.searchParams.set("code", code);
  callback.searchParams.set("state", state);
  return NextResponse.redirect(callback, { status: 302 });
}
