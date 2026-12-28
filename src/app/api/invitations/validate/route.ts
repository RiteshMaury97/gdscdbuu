import {
  applyInvitationRateLimit,
  firestoreInvitationStore,
} from "@/lib/invitations";
import {
  hasSameOrigin,
  readJsonBody,
  requestIdentity,
} from "@/lib/request-security";

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return Response.json({ valid: false }, { status: 403 });
  if (
    !(await applyInvitationRateLimit(
      "validate",
      requestIdentity(request),
      30,
      15 * 60 * 1000,
    ))
  )
    return Response.json({ valid: false }, { status: 429 });
  const parsed = await readJsonBody(request, 2048);
  if (!parsed.ok)
    return Response.json({ valid: false }, { status: parsed.status });
  const body = parsed.value as {
    token?: unknown;
  } | null;
  if (
    !body ||
    Object.keys(body).length !== 1 ||
    typeof body.token !== "string" ||
    body.token.length < 32 ||
    body.token.length > 100
  )
    return Response.json({ valid: false }, { status: 400 });
  const result = await firestoreInvitationStore.validate(body.token);
  return Response.json(result, {
    status: result.valid ? 200 : 400,
    headers: { "Cache-Control": "no-store" },
  });
}
