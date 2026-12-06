import { NextResponse } from "next/server";
import {
  checkPublicRateLimit,
  unsubscribeWithToken,
} from "@/lib/mail/subscriptions";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const form = await request.formData().catch(() => null);
    let token = String(
      form?.get("token") ??
        new URL(request.url).searchParams.get("token") ??
        "",
    );
    if (!token)
      token = String(
        ((await request.json().catch(() => ({}))) as { token?: string })
          .token ?? "",
      );
    if (!token) return new Response("Missing token", { status: 400 });
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown";
    await checkPublicRateLimit(ip, "unsubscribe", 20, 60 * 60 * 1000);
    const result = await unsubscribeWithToken(token);
    return new Response(result.ok ? "Unsubscribed" : result.message, {
      status: result.ok ? 200 : 400,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not unsubscribe.",
      },
      { status: 400 },
    );
  }
}
