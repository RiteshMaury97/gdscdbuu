import { NextResponse } from "next/server";
import {
  checkPublicRateLimit,
  requestSubscription,
} from "@/lib/mail/subscriptions";
import {
  hasSameOrigin,
  readJsonBody,
  requestIdentity,
} from "@/lib/request-security";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  try {
    const parsed = await readJsonBody(request, 2048);
    if (!parsed.ok)
      return NextResponse.json(
        { error: "Request is invalid or too large." },
        { status: parsed.status },
      );
    if (
      !parsed.value ||
      typeof parsed.value !== "object" ||
      Array.isArray(parsed.value)
    )
      return NextResponse.json(
        { error: "Enter valid subscription details." },
        { status: 400 },
      );
    const body = parsed.value as {
      email?: unknown;
      name?: unknown;
      website?: unknown;
    };
    if (
      Object.keys(body).some(
        (key) => !["email", "name", "website"].includes(key),
      )
    )
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    if (typeof body.website === "string" && body.website.trim())
      return NextResponse.json({
        message: "Check your inbox for a confirmation link.",
      });
    if (
      typeof body.email !== "string" ||
      body.email.length > 320 ||
      (body.name !== undefined &&
        (typeof body.name !== "string" || body.name.length > 80))
    )
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 },
      );
    const ip = requestIdentity(request);
    await checkPublicRateLimit(ip, "subscribe", 5, 60 * 60 * 1000);
    const message = await requestSubscription(
      body.email,
      typeof body.name === "string" ? body.name : "",
      "website",
      undefined,
      ip,
    );
    return NextResponse.json({ message });
  } catch (error) {
    const limited =
      error instanceof Error && error.message.startsWith("Too many requests");
    return NextResponse.json(
      {
        error:
          limited
            ? "Too many requests. Please try again later."
            : error instanceof Error
            ? error.message
            : "Could not subscribe. Try again later.",
      },
      {
        status: limited ? 429 : 400,
        ...(limited ? { headers: { "Retry-After": "3600" } } : {}),
      },
    );
  }
}
