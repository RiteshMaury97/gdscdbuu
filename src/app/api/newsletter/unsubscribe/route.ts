import { NextResponse } from "next/server";
import {
  checkPublicRateLimit,
  unsubscribeWithToken,
} from "@/lib/mail/subscriptions";
import { readRequestBytes, requestIdentity } from "@/lib/request-security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const queryToken = new URL(request.url).searchParams.get("token") ?? "";
    let bodyToken = "";
    if (request.body) {
      const boundedBody = await readRequestBytes(request, 4096);
      if (!boundedBody.ok)
        return NextResponse.json(
          { error: "Request is invalid or too large." },
          { status: boundedBody.status },
        );
      if (boundedBody.bytes.byteLength) {
        const contentType = request.headers
          .get("content-type")
          ?.split(";", 1)[0]
          .trim()
          .toLowerCase();
        const bodyText = new TextDecoder().decode(boundedBody.bytes);
        if (contentType === "application/x-www-form-urlencoded") {
          const params = new URLSearchParams(bodyText);
          const bodyTokens = params.getAll("token");
          const oneClickValues = params.getAll("List-Unsubscribe");
          if (
            [...params.keys()].some(
              (key) => key !== "token" && key !== "List-Unsubscribe",
            ) ||
            bodyTokens.length > 1 ||
            oneClickValues.length > 1 ||
            oneClickValues.some((value) => value !== "One-Click")
          )
            return NextResponse.json(
              { error: "Invalid request." },
              { status: 400 },
            );
          bodyToken = params.get("token") ?? "";
        } else if (contentType === "application/json") {
          let body: unknown;
          try {
            body = JSON.parse(bodyText) as unknown;
          } catch {
            return NextResponse.json(
              { error: "Invalid request." },
              { status: 400 },
            );
          }
          if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body) ||
            Object.keys(body).some((key) => key !== "token") ||
            ("token" in body && typeof body.token !== "string")
          )
            return NextResponse.json(
              { error: "Invalid request." },
              { status: 400 },
            );
          const bodyRecord = body as Record<string, unknown>;
          bodyToken = typeof bodyRecord.token === "string" ? bodyRecord.token : "";
        } else {
          return NextResponse.json(
            { error: "Invalid request." },
            { status: 415 },
          );
        }
      }
    }

    const token = queryToken || bodyToken;
    if (!token || token.length > 2048)
      return new Response("Missing or invalid token", { status: 400 });
    const ip = requestIdentity(request);
    await checkPublicRateLimit(ip, "unsubscribe", 20, 60 * 60 * 1000);
    const result = await unsubscribeWithToken(token);
    return new Response(result.ok ? "Unsubscribed" : result.message, {
      status: result.ok ? 200 : 400,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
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
              : "Could not unsubscribe.",
      },
      {
        status: limited ? 429 : 400,
        ...(limited ? { headers: { "Retry-After": "3600" } } : {}),
      },
    );
  }
}
