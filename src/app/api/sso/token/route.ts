import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/auth/server";
import { globalIdentityPath } from "@/lib/firestore-paths";
import { recordCentralActivity } from "@/lib/identity.server";
import { verifyPkceChallenge, signClientIdToken } from "@/lib/sso/protocol";
import { verifySsoClientSecret } from "@/lib/sso/clients.server";
import {
  consumeAuthorizationCode,
  createOpaqueAccessToken,
  checkSsoRateLimit,
} from "@/lib/sso/transactions.server";
import { hashOpaqueValue } from "@/lib/sso/protocol";
import { currentSessionRuntime } from "@/lib/sso/sessions.server";
import { recordVerifiedSsoPlatform } from "@/lib/sso/sources.server";
import { readRequestBytes, requestIdentity } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const config = currentSessionRuntime();
  if (config.platform !== "broker" || config.backend !== "redis")
    return NextResponse.json(
      { error: "Authorization broker is not configured." },
      { status: 503 },
    );
  try {
    const boundedBody = await readRequestBytes(request, 16_384);
    if (!boundedBody.ok)
      return NextResponse.json(
        { error: "Token request is too large." },
        { status: boundedBody.status },
      );
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    const form = await new Request(request.url, {
      method: "POST",
      headers,
      body: boundedBody.bytes as BodyInit,
    }).formData();
    const allowedFields = new Set([
      "grant_type",
      "client_id",
      "client_secret",
      "code",
      "redirect_uri",
      "code_verifier",
    ]);
    const formKeys = [...form.keys()];
    if (
      formKeys.length !== allowedFields.size ||
      formKeys.some((key) => !allowedFields.has(key)) ||
      new Set(formKeys).size !== allowedFields.size
    )
      return NextResponse.json(
        { error: "Client or token request is invalid." },
        { status: 400 },
      );
    const values = Object.fromEntries(
      [...allowedFields].map((key) => [key, form.get(key)]),
    );
    if (Object.values(values).some((value) => typeof value !== "string"))
      return NextResponse.json(
        { error: "Client or token request is invalid." },
        { status: 400 },
      );
    const clientId = values.client_id as string;
    const clientSecret = values.client_secret as string;
    const code = values.code as string;
    const redirectUri = values.redirect_uri as string;
    const verifier = values.code_verifier as string;
    const grantType = values.grant_type as string;
    if (
      clientId.length > 128 ||
      clientSecret.length > 512 ||
      code.length > 100 ||
      redirectUri.length > 2048 ||
      verifier.length > 128 ||
      grantType.length > 40
    )
      return NextResponse.json(
        { error: "Client or token request is invalid." },
        { status: 400 },
      );
    const allowed = await checkSsoRateLimit(
      hashOpaqueValue(`token:${clientId}:${requestIdentity(request)}`),
      60,
    );
    if (!allowed) {
      await recordCentralActivity({
        uid: "sso-system",
        platform: "gdg",
        website: config.issuer,
        type: "SSO_RATE_LIMITED",
        description: "An SSO token exchange exceeded its rate limit.",
        targetType: "sso_client",
        targetId: clientId.slice(0, 64),
        success: false,
      });
      return NextResponse.json(
        { error: "Too many token requests." },
        { status: 429 },
      );
    }
    const client = await verifySsoClientSecret(clientId, clientSecret);
    if (
      !client ||
      grantType !== "authorization_code" ||
      !code ||
      !redirectUri ||
      !verifier
    )
      return NextResponse.json(
        { error: "Client or token request is invalid." },
        { status: 400 },
      );
    const transaction = await consumeAuthorizationCode(code);
    if (
      !transaction ||
      transaction.clientId !== clientId ||
      transaction.redirectUri !== redirectUri ||
      !client.redirectUris.includes(redirectUri) ||
      !verifyPkceChallenge(verifier, transaction.codeChallenge, "S256")
    )
      return NextResponse.json(
        { error: "Authorization code is invalid or expired." },
        { status: 400 },
      );
    const db = getAdminFirestore();
    const [identity, membership, access] = await Promise.all([
      db.doc(globalIdentityPath(transaction.uid)).get(),
      db.doc(`platforms/${client.platform}/users/${transaction.uid}`).get(),
      db
        .doc(`platforms/${client.platform}/userAccess/${transaction.uid}`)
        .get(),
    ]);
    const membershipData = membership.data() ?? {};
    const accessData = access.data() ?? {};
    if (
      !identity.exists ||
      !membership.exists ||
      identity.data()?.status === "suspended" ||
      membershipData.status === "suspended" ||
      accessData.status === "suspended" ||
      accessData.organizations?.[client.platform]?.status === "suspended"
    )
      return NextResponse.json(
        { error: "Active platform membership is required." },
        { status: 403 },
      );
    await recordVerifiedSsoPlatform(
      transaction.uid,
      client.platform,
      identity.data()?.createdAt,
    );
    const now = Math.floor(Date.now() / 1000);
    const idToken = signClientIdToken(
      {
        iss: config.issuer,
        sub: transaction.uid,
        aud: clientId,
        iat: now,
        exp: now + 300,
        nonce: transaction.nonce,
        auth_time: transaction.authTime ?? now,
        ...(transaction.secondFactor
          ? { amr: [transaction.secondFactor] }
          : {}),
        ...(transaction.scopes.includes("email") &&
        typeof identity.data()?.email === "string"
          ? {
              email: identity.data()?.email as string,
              email_verified: identity.data()?.emailVerified === true,
            }
          : {}),
        ...(transaction.scopes.includes("profile")
          ? {
              name: String(identity.data()?.displayName ?? "").slice(0, 100),
              picture: String(identity.data()?.photoURL ?? "").slice(0, 2048),
            }
          : {}),
      },
      clientSecret,
    );
    const accessToken = await createOpaqueAccessToken(
      {
        uid: transaction.uid,
        clientId,
        scopes: transaction.scopes,
        expiresAt: Date.now() + 300_000,
      },
      300,
    );
    await recordCentralActivity({
      uid: transaction.uid,
      platform: client.platform,
      website: config.issuer,
      type: "SSO_AUTH_CODE_EXCHANGED",
      description: "A platform exchanged a short-lived authorization code.",
      targetType: "sso_client",
      targetId: clientId,
      targetMemberUid: transaction.uid,
      success: true,
    });
    return NextResponse.json(
      {
        access_token: accessToken,
        token_type: "Bearer",
        expires_in: 300,
        id_token: idToken,
        scope: transaction.scopes.join(" "),
      },
      { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Token exchange could not be completed." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
