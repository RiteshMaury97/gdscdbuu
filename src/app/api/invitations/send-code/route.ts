import {
  applyInvitationRateLimit,
  firestoreInvitationStore,
  hashInvitationToken,
  InvitationCodeCooldownError,
} from "@/lib/invitations";
import {
  hasSameOrigin,
  readJsonBody,
  requestIdentity,
} from "@/lib/request-security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return Response.json(
      { error: "Could not send a verification code." },
      { status: 403 },
    );
  const parsed = await readJsonBody(request, 2048);
  if (!parsed.ok)
    return Response.json(
      { error: "Could not send a verification code." },
      { status: parsed.status },
    );
  const body = parsed.value as {
    token?: unknown;
  } | null;
  if (
    !body ||
    Object.keys(body).length !== 1 ||
    typeof body?.token !== "string" ||
    body.token.length < 32 ||
    body.token.length > 100
  )
    return Response.json(
      { error: "Could not send a verification code." },
      { status: 400 },
    );
  const invitationKey = hashInvitationToken(body.token);
  const tokenLimit = await applyInvitationRateLimit(
    "send-code-token",
    invitationKey,
    5,
    60 * 60 * 1000,
  );
  const ipLimit = await applyInvitationRateLimit(
    "send-code-ip",
    requestIdentity(request),
    20,
    60 * 60 * 1000,
  );
  if (!tokenLimit || !ipLimit)
    return Response.json(
      { error: "Too many code requests. Try again later." },
      { status: 429 },
    );
  try {
    const result = await firestoreInvitationStore.sendCode(body.token);
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof InvitationCodeCooldownError)
      return Response.json(
        { error: error.message },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    return Response.json(
      {
        error:
          "Could not send a verification code. Check mail configuration and try again.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
