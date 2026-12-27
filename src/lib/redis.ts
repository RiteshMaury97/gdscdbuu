import "server-only";
import { Redis } from "@upstash/redis";
import { serverEnv } from "@/lib/env";
import { parseUpstashRestConfig } from "@/lib/sso/config";

let client: Redis | null = null;

/** Upstash's REST client is safe to reuse across serverless invocations. */
export function getRedisClient() {
  if (client) return client;
  const config = parseUpstashRestConfig({
    UPSTASH_REDIS_REST_URL: serverEnv("UPSTASH_REDIS_REST_URL"),
    UPSTASH_REDIS_REST_TOKEN: serverEnv("UPSTASH_REDIS_REST_TOKEN"),
  });
  client = new Redis({
    url: config.url,
    token: config.token,
    retry: { retries: 2 },
    signal: () => AbortSignal.timeout(5_000),
    cache: "no-store",
  });
  return client;
}
