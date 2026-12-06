import { NextResponse } from "next/server";
import {
  checkPublicRateLimit,
  requestSubscription,
} from "@/lib/mail/subscriptions";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: unknown;
      name?: unknown;
      website?: unknown;
    };
    if (typeof body.website === "string" && body.website.trim())
      return NextResponse.json({
        message: "Check your inbox for a confirmation link.",
      });
    if (typeof body.email !== "string" || body.email.length > 500)
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 },
      );
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown";
    await checkPublicRateLimit(ip, "subscribe", 5, 60 * 60 * 1000);
    const message = await requestSubscription(
      body.email,
      typeof body.name === "string" ? body.name.slice(0, 80) : "",
      "website",
      undefined,
      ip,
    );
    return NextResponse.json({ message });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not subscribe. Try again later.",
      },
      { status: 400 },
    );
  }
}
