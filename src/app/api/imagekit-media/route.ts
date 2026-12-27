import { NextResponse } from "next/server";
import { clientEnv } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const allowedPath =
  /^\/gdg-dbuu\/(certificate-templates|certificate-assets|fonts|profiles|team|events)\/[\w./-]+$/;

export async function GET(request: Request) {
  const endpoint = clientEnv.imageKitUrlEndpoint.replace(/\/$/, "");
  if (!endpoint)
    return NextResponse.json(
      { error: "ImageKit is not configured." },
      { status: 503 },
    );
  const filePath = new URL(request.url).searchParams.get("filePath") ?? "";
  if (!allowedPath.test(filePath) || filePath.split("/").includes(".."))
    return NextResponse.json({ error: "Invalid media path." }, { status: 400 });
  const response = await fetch(`${endpoint}${filePath}`, {
    cache: "force-cache",
  });
  if (!response.ok)
    return NextResponse.json(
      { error: "Media could not be loaded." },
      { status: response.status === 404 ? 404 : 502 },
    );
  return new Response(response.body, {
    headers: {
      "content-type":
        response.headers.get("content-type") ?? "application/octet-stream",
      "cache-control":
        "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      "x-content-type-options": "nosniff",
    },
  });
}
