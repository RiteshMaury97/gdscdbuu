import {
  applyInvitationRateLimit,
  firestoreInvitationStore,
  InvitationCodeInvalidError,
} from "@/lib/invitations";
import { verifyFirebaseIdToken } from "@/lib/auth/server";
import {
  hasSameOrigin,
  readJsonBody,
  requestIdentity,
} from "@/lib/request-security";

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return Response.json(
      { error: "Invitation is invalid or unavailable." },
      { status: 403 },
    );
  const bearer = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/i)?.[1];
  const parsed = await readJsonBody(request, 2048);
  if (!parsed.ok)
    return Response.json(
      { error: "Invitation is invalid or unavailable." },
      { status: parsed.status },
    );
  const body = parsed.value as {
    token?: unknown;
    code?: unknown;
  } | null;
  if (
    !body ||
    Object.keys(body).length !== 2 ||
    !bearer ||
    typeof body?.token !== "string" ||
    body.token.length < 32 ||
    body.token.length > 100 ||
    typeof body.code !== "string" ||
    !/^\d{6}$/.test(body.code)
  )
    return Response.json(
      { error: "Invitation is invalid or unavailable." },
      { status: 400 },
    );
  try {
    const identity = await verifyFirebaseIdToken(bearer);
    if (!identity.email)
      return Response.json(
        { error: "Sign in with the invited email address before continuing." },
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
      body.code,
    );
    return Response.json(
      { success: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof InvitationCodeInvalidError
            ? error.message
            : "Invitation is invalid or unavailable.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
}
