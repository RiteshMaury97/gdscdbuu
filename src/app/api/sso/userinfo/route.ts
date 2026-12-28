import { NextResponse } from "next/server";
import { getAdminFirestore } from "@/lib/auth/server";
import { globalIdentityPath } from "@/lib/firestore-paths";
import { getSsoClient } from "@/lib/sso/clients.server";
import { readOpaqueAccessToken } from "@/lib/sso/transactions.server";
import { currentSessionRuntime } from "@/lib/sso/sessions.server";
import { checkSsoRateLimit } from "@/lib/sso/transactions.server";
import { hashOpaqueValue } from "@/lib/sso/protocol";
import { requestIdentity } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = currentSessionRuntime();
  if (config.platform !== "broker" || config.backend !== "redis")
    return NextResponse.json({ error: "Not configured." }, { status: 503 });
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer ([A-Za-z0-9_-]{40,50})$/)?.[1];
  if (!token)
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const record = await readOpaqueAccessToken(token);
    if (!record)
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    const allowed = await checkSsoRateLimit(
      hashOpaqueValue(
        `userinfo:${record.clientId}:${requestIdentity(request)}`,
      ),
      60,
    );
    if (!allowed)
      return NextResponse.json(
        { error: "Too many userinfo requests." },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    const client = await getSsoClient(record.clientId);
    if (!client?.active)
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    const db = getAdminFirestore();
    const [identity, membership, access] = await Promise.all([
      db.doc(globalIdentityPath(record.uid)).get(),
      db.doc(`platforms/${client.platform}/users/${record.uid}`).get(),
      db.doc(`platforms/${client.platform}/userAccess/${record.uid}`).get(),
    ]);
    if (
      !identity.exists ||
      !membership.exists ||
      identity.data()?.status === "suspended" ||
      membership.data()?.status === "suspended" ||
      access.data()?.status === "suspended" ||
      access.data()?.organizations?.[client.platform]?.status === "suspended"
    )
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    const claims: Record<string, unknown> = { sub: record.uid };
    if (record.scopes.includes("email")) {
      claims.email = identity.data()?.email ?? "";
      claims.email_verified = identity.data()?.emailVerified === true;
    }
    if (record.scopes.includes("profile")) {
      claims.name = identity.data()?.displayName ?? "";
      claims.picture = identity.data()?.photoURL ?? "";
    }
    return NextResponse.json(claims, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "User information is unavailable." },
      { status: 503 },
    );
  }
}
