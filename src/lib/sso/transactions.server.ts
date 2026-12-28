import "server-only";
import { getRedisClient } from "@/lib/redis";
import { checkRateLimit } from "@/lib/rate-limit.server";
import { hashOpaqueValue } from "./protocol";

export type AuthorizationCodeRecord = {
  uid: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  nonce: string;
  secondFactor?: string;
  authTime?: number;
  scopes: string[];
  createdAt: number;
  expiresAt: number;
};

export type OAuthStateRecord = {
  verifier: string;
  nonce: string;
  redirectUri: string;
  nextPath: string;
  createdAt: number;
};

const codeKey = (code: string) => `sso:v1:auth-code:${hashOpaqueValue(code)}`;
const stateKey = (state: string) =>
  `sso:v1:oauth-state:${hashOpaqueValue(state)}`;
const accessKey = (token: string) => `sso:v1:access:${hashOpaqueValue(token)}`;

function parseObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export async function storeAuthorizationCode(
  code: string,
  record: AuthorizationCodeRecord,
  ttlSeconds: number,
) {
  if (ttlSeconds < 1 || ttlSeconds > 120)
    throw new Error("Authorization code lifetime is invalid.");
  const redis = await getRedisClient();
  const stored = await redis.set(codeKey(code), record, {
    ex: ttlSeconds,
    nx: true,
  });
  if (stored !== "OK")
    throw new Error("Authorization code could not be stored.");
}

export async function consumeAuthorizationCode(
  code: string,
): Promise<AuthorizationCodeRecord | null> {
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(code)) return null;
  const redis = await getRedisClient();
  const record = parseObject(await redis.getdel<unknown>(codeKey(code)));
  if (
    !record ||
    typeof record.uid !== "string" ||
    typeof record.clientId !== "string" ||
    typeof record.redirectUri !== "string" ||
    typeof record.codeChallenge !== "string" ||
    typeof record.nonce !== "string" ||
    (record.secondFactor !== undefined &&
      typeof record.secondFactor !== "string") ||
    (record.authTime !== undefined && typeof record.authTime !== "number") ||
    !Array.isArray(record.scopes) ||
    typeof record.createdAt !== "number" ||
    typeof record.expiresAt !== "number" ||
    record.expiresAt <= Date.now()
  )
    return null;
  return record as unknown as AuthorizationCodeRecord;
}

export async function storeOAuthState(
  state: string,
  record: OAuthStateRecord,
  ttlSeconds = 300,
) {
  if (ttlSeconds < 30 || ttlSeconds > 600)
    throw new Error("OAuth state lifetime is invalid.");
  const redis = await getRedisClient();
  const stored = await redis.set(stateKey(state), record, {
    ex: ttlSeconds,
    nx: true,
  });
  if (stored !== "OK") throw new Error("OAuth state could not be stored.");
}

export async function consumeOAuthState(
  state: string,
): Promise<OAuthStateRecord | null> {
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(state)) return null;
  const redis = await getRedisClient();
  const record = parseObject(await redis.getdel<unknown>(stateKey(state)));
  if (
    !record ||
    typeof record.verifier !== "string" ||
    typeof record.nonce !== "string" ||
    typeof record.redirectUri !== "string" ||
    typeof record.nextPath !== "string" ||
    typeof record.createdAt !== "number" ||
    Date.now() - record.createdAt > 600_000
  )
    return null;
  return record as unknown as OAuthStateRecord;
}

export type AccessTokenRecord = {
  uid: string;
  clientId: string;
  scopes: string[];
  expiresAt: number;
};

export async function createOpaqueAccessToken(
  record: AccessTokenRecord,
  ttlSeconds = 300,
) {
  if (ttlSeconds < 30 || ttlSeconds > 600)
    throw new Error("Access token lifetime is invalid.");
  const token = (await import("node:crypto"))
    .randomBytes(32)
    .toString("base64url");
  const redis = await getRedisClient();
  const stored = await redis.set(accessKey(token), record, {
    ex: ttlSeconds,
    nx: true,
  });
  if (stored !== "OK") throw new Error("Access token could not be stored.");
  return token;
}

export async function readOpaqueAccessToken(
  token: string,
): Promise<AccessTokenRecord | null> {
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return null;
  const redis = await getRedisClient();
  const record = parseObject(await redis.get<unknown>(accessKey(token)));
  if (
    !record ||
    typeof record.uid !== "string" ||
    typeof record.clientId !== "string" ||
    !Array.isArray(record.scopes) ||
    typeof record.expiresAt !== "number" ||
    record.expiresAt <= Date.now()
  )
    return null;
  return record as unknown as AccessTokenRecord;
}

export async function checkSsoRateLimit(
  identifierHash: string,
  windowSeconds: number,
) {
  if (
    !/^[a-f0-9]{64}$/.test(identifierHash) ||
    windowSeconds < 1 ||
    windowSeconds > 3600
  )
    throw new Error("Rate limit configuration is invalid.");
  return checkRateLimit({
    prefix: "sso:v1:rate-limit",
    identifier: identifierHash,
    maximum: 30,
    windowMs: windowSeconds * 1000,
  });
}
