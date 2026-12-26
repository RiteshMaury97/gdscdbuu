import {
  applyInvitationRateLimit,
  firestoreInvitationStore,
} from "@/lib/invitations";
import { hasSameOrigin, requestIdentity } from "@/lib/request-security";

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
  const body = (await request.json().catch(() => null)) as {
    token?: unknown;
  } | null;
  if (typeof body?.token !== "string")
    return Response.json({ valid: false }, { status: 400 });
  const result = await firestoreInvitationStore.validate(body.token);
  return Response.json(result, {
    status: result.valid ? 200 : 400,
    headers: { "Cache-Control": "no-store" },
  });
}
