import "server-only";
import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { getRedisClient } from "@/lib/redis";

type RateLimitAlgorithm = "fixed" | "sliding";

const limiters = new Map<string, Ratelimit>();

/** Shared, server-only Upstash rate limiting for application request flows. */
export async function checkRateLimit(options: {
  prefix: string;
  identifier: string;
  maximum: number;
  windowMs: number;
  algorithm?: RateLimitAlgorithm;
}) {
  const { prefix, identifier, maximum, windowMs, algorithm = "fixed" } =
    options;
  if (
    !/^[a-z0-9:_-]{1,80}$/i.test(prefix) ||
    !identifier ||
    !Number.isSafeInteger(maximum) ||
    maximum < 1 ||
    !Number.isSafeInteger(windowMs) ||
    windowMs < 1 ||
    windowMs > 31_536_000_000
  )
    throw new Error("Rate limit configuration is invalid.");

  const effectivePrefix = `${prefix}:${algorithm}:${maximum}:${windowMs}`;
  const cacheKey = effectivePrefix;
  let limiter = limiters.get(cacheKey);
  if (!limiter) {
    const window = `${windowMs} ms` as `${number} ms`;
    limiter = new Ratelimit({
      redis: getRedisClient(),
      limiter:
        algorithm === "sliding"
          ? Ratelimit.slidingWindow(maximum, window)
          : Ratelimit.fixedWindow(maximum, window),
      prefix: effectivePrefix,
      analytics: false,
    });
    limiters.set(cacheKey, limiter);
  }

  const identifierHash = createHash("sha256").update(identifier).digest("hex");
  return (await limiter.limit(identifierHash)).success;
}
