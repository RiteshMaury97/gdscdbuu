import type { PlatformId } from "@/lib/firestore-paths";

export type SessionBackend = "firebase" | "redis";
export type SessionPlatform = PlatformId | "broker";

export type SsoRuntimeConfig = {
  backend: SessionBackend;
  platform: SessionPlatform;
  baseUrl: string;
  issuer: string;
  sessionTtlSeconds: number;
  idleTimeoutSeconds: number;
  maxSessionSeconds: number;
  codeTtlSeconds: number;
};

export type UpstashRestConfig = {
  url: string;
  token: string;
};

function positiveInteger(
  value: string | undefined,
  fallback: number,
  name: string,
) {
  if (!value) return fallback;
  if (!/^\d+$/.test(value))
    throw new Error(`${name} must be a positive integer.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1)
    throw new Error(`${name} must be a positive integer.`);
  return parsed;
}

export function parseSsoRuntimeConfig(
  env: Record<string, string | undefined>,
): SsoRuntimeConfig {
  const backend = env.AUTH_SESSION_BACKEND || "firebase";
  if (backend !== "firebase" && backend !== "redis")
    throw new Error("AUTH_SESSION_BACKEND must be firebase or redis.");
  const platform = env.AUTH_PLATFORM_ID || "gdg";
  if (platform !== "gdg" && platform !== "awsSbgl" && platform !== "broker")
    throw new Error("AUTH_PLATFORM_ID is not a supported platform.");
  const sessionTtlSeconds = positiveInteger(
    env.AUTH_SESSION_TTL_SECONDS,
    43_200,
    "AUTH_SESSION_TTL_SECONDS",
  );
  const idleTimeoutSeconds = positiveInteger(
    env.AUTH_IDLE_TIMEOUT_SECONDS,
    1_800,
    "AUTH_IDLE_TIMEOUT_SECONDS",
  );
  const maxSessionSeconds = positiveInteger(
    env.AUTH_MAX_SESSION_SECONDS,
    604_800,
    "AUTH_MAX_SESSION_SECONDS",
  );
  const codeTtlSeconds = positiveInteger(
    env.AUTH_CODE_TTL_SECONDS,
    60,
    "AUTH_CODE_TTL_SECONDS",
  );
  if (
    idleTimeoutSeconds > sessionTtlSeconds ||
    sessionTtlSeconds > maxSessionSeconds
  )
    throw new Error(
      "Session idle, session, and maximum lifetimes must be ordered.",
    );
  const baseUrl = env.AUTH_BASE_URL || "http://localhost:3000";
  const issuer = env.AUTH_ISSUER || baseUrl;
  for (const [name, value] of [
    ["AUTH_BASE_URL", baseUrl],
    ["AUTH_ISSUER", issuer],
  ] as const) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new Error(`${name} must be an absolute URL.`);
    }
    if (
      url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname)
      )
    )
      throw new Error(`${name} must use HTTPS outside localhost.`);
    if (url.username || url.password || url.search || url.hash)
      throw new Error(
        `${name} must not contain credentials, query, or fragment data.`,
      );
  }
  return {
    backend,
    platform,
    baseUrl: baseUrl.replace(/\/$/, ""),
    issuer: issuer.replace(/\/$/, ""),
    sessionTtlSeconds,
    idleTimeoutSeconds,
    maxSessionSeconds,
    codeTtlSeconds,
  };
}

export function parseUpstashRestConfig(
  env: Record<string, string | undefined>,
): UpstashRestConfig {
  const rawUrl = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!rawUrl || !token)
    throw new Error("Upstash Redis URL and token are required for Redis-backed application services.");
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("UPSTASH_REDIS_REST_URL must be an absolute URL.");
  }
  if (
    url.protocol !== "https:" ||
    !url.hostname.endsWith(".upstash.io") ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error(
      "UPSTASH_REDIS_REST_URL must be a secure Upstash REST endpoint.",
    );
  return { url: url.toString().replace(/\/$/, ""), token };
}
