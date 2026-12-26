import {
  applyInvitationRateLimit,
  firestoreInvitationStore,
} from "@/lib/invitations";
import { verifyFirebaseIdToken } from "@/lib/auth/server";
import { hasSameOrigin, requestIdentity } from "@/lib/request-security";

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return Response.json(
      { error: "Invitation is invalid or unavailable." },
      { status: 403 },
    );
  const bearer = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/i)?.[1];
  const body = (await request.json().catch(() => null)) as {
    token?: unknown;
  } | null;
  if (!bearer || typeof body?.token !== "string")
    return Response.json(
      { error: "Invitation is invalid or unavailable." },
      { status: 400 },
    );
  try {
    const identity = await verifyFirebaseIdToken(bearer);
    if (identity.email_verified !== true || !identity.email)
      return Response.json(
        { error: "Verify the invited email address before continuing." },
        { status: 403 },
      );
    if (
      !(await applyInvitationRateLimit(
        "redeem",
        `${identity.uid}:${requestIdentity(request)}`,
        8,
        60 * 60 * 1000,
      ))
    )
      return Response.json(
        { error: "Please wait before trying again." },
        { status: 429 },
      );
    await firestoreInvitationStore.redeem(
      body.token,
      identity.uid,
      identity.email,
    );
    return Response.json(
      { success: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Invitation is invalid or unavailable." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
}
