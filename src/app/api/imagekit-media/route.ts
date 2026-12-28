import { NextResponse } from "next/server";
import { clientEnv } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const allowedPath =
  /^\/gdg-dbuu\/(certificate-templates|certificate-assets|fonts|profiles|team|events)\/[\w./-]+$/;

export async function GET(request: Request) {
  let endpoint: URL;
  try {
    endpoint = new URL(clientEnv.imageKitUrlEndpoint);
  } catch {
    return NextResponse.json(
      { error: "ImageKit is not configured." },
      { status: 503 },
    );
  }
  if (endpoint.protocol !== "https:")
    return NextResponse.json(
      { error: "ImageKit is not configured securely." },
      { status: 503 },
    );
  const filePath = new URL(request.url).searchParams.get("filePath") ?? "";
  if (!allowedPath.test(filePath) || filePath.split("/").includes(".."))
    return NextResponse.json({ error: "Invalid media path." }, { status: 400 });
  const target = new URL(
    `${endpoint.toString().replace(/\/$/, "")}${filePath}`,
  );
  if (target.origin !== endpoint.origin)
    return NextResponse.json({ error: "Invalid media path." }, { status: 400 });
  let response: Response;
  try {
    response = await fetch(target, {
      cache: "force-cache",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return NextResponse.json(
      { error: "Media could not be loaded." },
      { status: 502 },
    );
  }
  if (!response.ok)
    return NextResponse.json(
      { error: "Media could not be loaded." },
      { status: response.status === 404 ? 404 : 502 },
    );
  const contentType =
    response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ??
    "";
  const allowedType =
    /^image\/(?:jpeg|png|webp|gif)$/.test(contentType) ||
    /^font\/(?:ttf|otf|woff|woff2)$/.test(contentType) ||
    ["application/font-woff", "application/vnd.ms-opentype"].includes(
      contentType,
    );
  if (!allowedType)
    return NextResponse.json(
      { error: "Unsupported media type." },
      { status: 415 },
    );
  return new Response(response.body, {
    headers: {
      "content-type": contentType,
      "cache-control":
        "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      "x-content-type-options": "nosniff",
    },
  });
}
