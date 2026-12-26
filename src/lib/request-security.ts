import { clientEnv } from "@/lib/env";

export function hasSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(clientEnv.siteUrl).origin;
  } catch {
    return false;
  }
}

export function requestIdentity(request: Request) {
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  return (forwarded || request.headers.get("x-real-ip") || "unknown").slice(
    0,
    80,
  );
}
