import { getUploadAuthParams } from "@imagekit/next/server";
import { NextResponse } from "next/server";
import { authorizeImageKitRequest } from "@/lib/imagekit/auth";
import { IMAGEKIT_FOLDERS } from "@/lib/imagekit/types";
import { clientEnv, serverEnv } from "@/lib/env";

export const runtime = "nodejs";
const imageTypes = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function POST(request: Request) {
  const user = await authorizeImageKitRequest(request);
  if (!user.ok)
    return NextResponse.json({ error: user.error }, { status: user.status });
  const publicKey = clientEnv.imageKitPublicKey;
  const privateKey = serverEnv("IMAGEKIT_PRIVATE_KEY");
  if (!publicKey || !privateKey)
    return NextResponse.json(
      { error: "ImageKit is not configured on the server." },
      { status: 500 },
    );
  let body: {
    folder?: string;
    fileName?: string;
    size?: number;
    contentType?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const folder = body.folder;
  const profilePrefix = "/gdg-dbuu/profiles/";
  const isProfile = Boolean(folder?.startsWith(profilePrefix));
  if (
    !folder ||
    (!(IMAGEKIT_FOLDERS as readonly string[]).includes(folder) &&
      !(isProfile && folder === `${profilePrefix}${user.uid}`))
  )
    return NextResponse.json(
      { error: "Upload folder is not allowed." },
      { status: 400 },
    );
  if (!isProfile && !user.isAdmin)
    return NextResponse.json(
      { error: "Admin access is required for this upload." },
      { status: 403 },
    );
  if (!body.fileName || !/^[\w.-]{1,120}$/.test(body.fileName))
    return NextResponse.json(
      { error: "Invalid profile image name." },
      { status: 400 },
    );
  const type = body.contentType ?? "";
  const allowed = folder.endsWith("/fonts")
    ? [
        "font/ttf",
        "font/otf",
        "font/woff",
        "font/woff2",
        "application/octet-stream",
      ]
    : [...imageTypes];
  if (!allowed.includes(type))
    return NextResponse.json(
      { error: "That file type is not allowed." },
      { status: 415 },
    );
  const maxSize = folder.endsWith("/certificate-assets")
    ? 12 * 1024 * 1024
    : 5 * 1024 * 1024;
  if (
    !Number.isFinite(body.size) ||
    (body.size ?? 0) <= 0 ||
    (body.size ?? 0) > maxSize
  )
    return NextResponse.json(
      { error: `Files must be smaller than ${maxSize / 1024 / 1024} MB.` },
      { status: 413 },
    );
  const auth = getUploadAuthParams({
    privateKey,
    publicKey,
    expire: Math.floor(Date.now() / 1000) + 5 * 60,
  });
  return NextResponse.json({ ...auth, publicKey, folder, expire: auth.expire });
}
