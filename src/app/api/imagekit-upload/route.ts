import { NextResponse } from "next/server";
import { authorizeImageKitRequest } from "@/lib/imagekit/auth";
import { serverEnv } from "@/lib/env";
import {
  UploadPolicyError,
  validateImageKitUpload,
} from "@/lib/imagekit/upload-policy";
import { checkRateLimit } from "@/lib/rate-limit.server";
import {
  hasSameOrigin,
  readRequestBytes,
  requestIdentity,
} from "@/lib/request-security";

export const runtime = "nodejs";
const MiB = 1024 * 1024;
const maxRequestBytes = 12 * MiB + 128 * 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  const user = await authorizeImageKitRequest(request);
  if (!user.ok)
    return NextResponse.json({ error: user.error }, { status: user.status });
  const [uidAllowed, ipAllowed] = await Promise.all([
    checkRateLimit({
      prefix: "gdg:v1:image-upload-uid",
      identifier: user.uid,
      maximum: 80,
      windowMs: 60 * 60_000,
      algorithm: "sliding",
    }),
    checkRateLimit({
      prefix: "gdg:v1:image-upload-ip",
      identifier: requestIdentity(request),
      maximum: 200,
      windowMs: 60 * 60_000,
      algorithm: "sliding",
    }),
  ]);
  if (!uidAllowed || !ipAllowed)
    return NextResponse.json(
      { error: "Too many uploads. Try again later." },
      { status: 429, headers: { "Retry-After": "3600" } },
    );

  const privateKey = serverEnv("IMAGEKIT_PRIVATE_KEY");
  if (!privateKey)
    return NextResponse.json(
      { error: "ImageKit is not configured on the server." },
      { status: 500 },
    );

  const boundedBody = await readRequestBytes(request, maxRequestBytes);
  if (!boundedBody.ok)
    return NextResponse.json(
      {
        error:
          boundedBody.status === 413
            ? "Upload is too large."
            : "Invalid upload request.",
      },
      { status: boundedBody.status },
    );
  let form: FormData;
  try {
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    form = await new Request(request.url, {
      method: "POST",
      headers,
      body: boundedBody.bytes as BodyInit,
    }).formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid upload request." },
      { status: 400 },
    );
  }
  const allowedFields = new Set(["file", "folder", "fileName"]);
  if ([...form.keys()].some((key) => !allowedFields.has(key)))
    return NextResponse.json(
      { error: "Invalid upload request." },
      { status: 400 },
    );

  const files = form.getAll("file");
  const folder = form.get("folder");
  const requestedName = form.get("fileName");
  const file = files[0];
  if (
    files.length !== 1 ||
    typeof folder !== "string" ||
    typeof requestedName !== "string" ||
    typeof File === "undefined" ||
    !(file instanceof File)
  )
    return NextResponse.json(
      { error: "Invalid upload request." },
      { status: 400 },
    );

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return NextResponse.json(
      { error: "Could not read the uploaded file." },
      { status: 400 },
    );
  }

  let policy: ReturnType<typeof validateImageKitUpload>;
  try {
    policy = validateImageKitUpload({
      actor: { uid: user.uid, isAdmin: user.isAdmin },
      folder,
      fileName: requestedName,
      bytes,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Upload is not allowed.",
      },
      { status: error instanceof UploadPolicyError ? error.status : 400 },
    );
  }

  const uploadForm = new FormData();
  uploadForm.set(
    "file",
    new Blob([Buffer.from(bytes)], { type: policy.contentType }),
    policy.fileName,
  );
  uploadForm.set("fileName", policy.fileName);
  uploadForm.set("folder", folder);
  // Members may replace their own profile photo; staff are authorized for
  // replacements in staff folders. The namespace check above prevents cross-user replacement.
  uploadForm.set("useUniqueFileName", "false");
  uploadForm.set("overwriteFile", "true");
  uploadForm.set("responseFields", "fileId,name,url,filePath,width,height");

  let response: Response;
  try {
    response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`,
      },
      body: uploadForm,
      signal: request.signal,
    });
  } catch {
    return NextResponse.json(
      { error: "ImageKit could not complete the upload." },
      { status: 502 },
    );
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    return NextResponse.json(
      { error: "ImageKit returned an invalid upload response." },
      { status: 502 },
    );
  }
  if (!response.ok || !isRecord(result))
    return NextResponse.json(
      { error: "ImageKit could not complete the upload." },
      { status: 502 },
    );
  if (
    typeof result.url !== "string" ||
    typeof result.fileId !== "string" ||
    typeof result.filePath !== "string" ||
    typeof result.name !== "string"
  )
    return NextResponse.json(
      { error: "ImageKit returned incomplete upload details." },
      { status: 502 },
    );

  return NextResponse.json({
    url: result.url,
    fileId: result.fileId,
    filePath: result.filePath,
    name: result.name,
    width: typeof result.width === "number" ? result.width : 0,
    height: typeof result.height === "number" ? result.height : 0,
  });
}
