import { NextResponse } from "next/server";
import { authorizeImageKitRequest } from "@/lib/imagekit/auth";
import { serverEnv } from "@/lib/env";

export const runtime = "nodejs";
export async function DELETE(request: Request) {
  const user = await authorizeImageKitRequest(request);
  if (!user.ok)
    return NextResponse.json({ error: user.error }, { status: user.status });
  if (!user.isAdmin)
    return NextResponse.json(
      { error: "Admin access is required." },
      { status: 403 },
    );
  const privateKey = serverEnv("IMAGEKIT_PRIVATE_KEY");
  if (!privateKey)
    return NextResponse.json(
      { error: "ImageKit is not configured on the server." },
      { status: 500 },
    );
  const { fileId } = (await request.json().catch(() => ({}))) as {
    fileId?: string;
  };
  if (!fileId || !/^[\w-]+$/.test(fileId))
    return NextResponse.json(
      { error: "A valid file ID is required." },
      { status: 400 },
    );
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
