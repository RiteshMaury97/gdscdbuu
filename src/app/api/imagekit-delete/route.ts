import { NextResponse } from "next/server";
import { authorizeImageKitRequest } from "@/lib/imagekit/auth";
import { serverEnv } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit.server";
import {
  hasSameOrigin,
  readJsonBody,
  requestIdentity,
} from "@/lib/request-security";

export const runtime = "nodejs";
export async function DELETE(request: Request) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  const user = await authorizeImageKitRequest(request);
  if (!user.ok)
    return NextResponse.json({ error: user.error }, { status: user.status });
  if (!user.isAdmin)
    return NextResponse.json(
      { error: "Admin access is required." },
      { status: 403 },
    );
  const [uidAllowed, ipAllowed] = await Promise.all([
    checkRateLimit({
      prefix: "gdg:v1:image-delete-uid",
      identifier: user.uid,
      maximum: 30,
      windowMs: 60 * 60_000,
      algorithm: "sliding",
    }),
    checkRateLimit({
      prefix: "gdg:v1:image-delete-ip",
      identifier: requestIdentity(request),
      maximum: 60,
      windowMs: 60 * 60_000,
      algorithm: "sliding",
    }),
  ]);
  if (!uidAllowed || !ipAllowed)
    return NextResponse.json(
      { error: "Too many deletion requests." },
      { status: 429, headers: { "Retry-After": "3600" } },
    );
  const privateKey = serverEnv("IMAGEKIT_PRIVATE_KEY");
  if (!privateKey)
    return NextResponse.json(
      { error: "ImageKit is not configured on the server." },
      { status: 500 },
    );
  const parsed = await readJsonBody(request, 2048);
  if (
    !parsed.ok ||
    !parsed.value ||
    typeof parsed.value !== "object" ||
    Array.isArray(parsed.value) ||
    Object.keys(parsed.value).length !== 1 ||
    typeof (parsed.value as Record<string, unknown>).fileId !== "string" ||
    !/^[\w-]{1,200}$/.test((parsed.value as Record<string, string>).fileId)
  )
    return NextResponse.json(
      { error: "A valid file ID is required." },
      { status: parsed.ok ? 400 : parsed.status },
    );
  const fileId = (parsed.value as { fileId: string }).fileId;
  const response = await fetch(
    `https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`,
    {
      method: "DELETE",
      headers: {
        authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`,
      },
    },
  );
  if (!response.ok && response.status !== 404)
    return NextResponse.json(
      { error: "ImageKit could not delete this file." },
      { status: 502 },
    );
  return NextResponse.json({ deleted: true });
}
