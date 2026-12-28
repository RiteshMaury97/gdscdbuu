import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { parseSsoRuntimeConfig, type SessionPlatform } from "./config";
import { getRedisClient } from "@/lib/redis";
import { initialSessionExpiry } from "./session-policy";

export type RedisSession = {
  idHash: string;
  uid: string;
  platform: SessionPlatform;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  absoluteExpiresAt: number;
  authTime?: number;
  secondFactor?: string;
  device?: string;
  revoked: false;
};

export type PublicSession = Omit<RedisSession, "revoked">;

const runtimeConfig = () =>
  parseSsoRuntimeConfig({
    AUTH_SESSION_BACKEND: serverEnv("AUTH_SESSION_BACKEND"),
    AUTH_PLATFORM_ID: serverEnv("AUTH_PLATFORM_ID"),
    AUTH_BASE_URL: serverEnv("AUTH_BASE_URL"),
    AUTH_ISSUER: serverEnv("AUTH_ISSUER"),
    AUTH_SESSION_TTL_SECONDS: serverEnv("AUTH_SESSION_TTL_SECONDS"),
    AUTH_IDLE_TIMEOUT_SECONDS: serverEnv("AUTH_IDLE_TIMEOUT_SECONDS"),
    AUTH_MAX_SESSION_SECONDS: serverEnv("AUTH_MAX_SESSION_SECONDS"),
    AUTH_CODE_TTL_SECONDS: serverEnv("AUTH_CODE_TTL_SECONDS"),
  });

const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const sessionKey = (hash: string) => `sso:v1:session:${hash}`;
const userIndexKey = (uid: string) => `sso:v1:user-sessions:${uid}`;
const platformIndexKey = (platform: string, uid: string) =>
  `sso:v1:platform-sessions:${platform}:${uid}`;

function parseRecord(parsed: unknown): RedisSession | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return null;
  const record = parsed as Record<string, unknown>;
  if (
    typeof record.idHash !== "string" ||
    typeof record.uid !== "string" ||
    !record.uid ||
    (record.platform !== "gdg" &&
      record.platform !== "awsSbgl" &&
      record.platform !== "broker") ||
    typeof record.createdAt !== "number" ||
    typeof record.lastActivityAt !== "number" ||
    typeof record.expiresAt !== "number" ||
    typeof record.absoluteExpiresAt !== "number" ||
    (record.secondFactor !== undefined &&
      typeof record.secondFactor !== "string") ||
    (record.device !== undefined && typeof record.device !== "string") ||
    record.revoked !== false
  )
    return null;
  return record as unknown as RedisSession;
}

export async function createRedisSession(
  uid: string,
  platform = runtimeConfig().platform,
  secondFactor?: string,
  device?: string,
  authTime = Date.now(),
) {
  if (!uid || uid.length > 160) throw new Error("Session identity is invalid.");
  const config = runtimeConfig();
  const now = Date.now();
  const ttlSeconds = Math.min(
    config.sessionTtlSeconds,
    config.idleTimeoutSeconds,
  );
  const expiry = initialSessionExpiry(
    now,
    ttlSeconds,
    config.maxSessionSeconds,
  );
  const absoluteExpiresAt = now + config.maxSessionSeconds * 1000;
  const expiresAt = expiry.expiresAt;
  const token = randomBytes(32).toString("base64url");
  const idHash = digest(token);
  const record: RedisSession = {
    idHash,
    uid,
    platform,
    createdAt: now,
    lastActivityAt: now,
    expiresAt,
    absoluteExpiresAt,
    authTime: Math.min(authTime, now),
    ...(secondFactor ? { secondFactor } : {}),
    ...(device ? { device: device.slice(0, 80) } : {}),
    revoked: false,
  };
  const redis = await getRedisClient();
  const result = await redis
    .multi()
    .set(sessionKey(idHash), record, {
      ex: ttlSeconds,
      nx: true,
    })
    .sadd(userIndexKey(uid), idHash)
    .expire(userIndexKey(uid), config.maxSessionSeconds)
    .sadd(platformIndexKey(platform, uid), idHash)
    .expire(platformIndexKey(platform, uid), config.maxSessionSeconds)
    .exec();
  if (!result || String(result[0]) !== "OK")
    throw new Error("Redis session could not be created.");
  return { cookie: token, record };
}

const touchScript = `
local raw = redis.call('GET', KEYS[1])
if not raw then return false end
local s = cjson.decode(raw)
local now = tonumber(ARGV[1])
local idle = tonumber(ARGV[2]) * 1000
local expected = ARGV[3]
if s.revoked ~= false or s.platform ~= expected then return false end
if tonumber(s.absoluteExpiresAt) <= now or tonumber(s.lastActivityAt) + idle <= now then
  redis.call('DEL', KEYS[1])
  redis.call('SREM', KEYS[2], s.idHash)
  redis.call('SREM', KEYS[3], s.idHash)
  return false
end
s.lastActivityAt = now
local remaining = math.min(idle, tonumber(s.absoluteExpiresAt) - now)
s.expiresAt = now + remaining
redis.call('SET', KEYS[1], cjson.encode(s), 'PX', math.max(1, math.floor(remaining)))
return cjson.encode(s)
`;

export async function verifyRedisSession(
  token: string,
  expectedPlatform = runtimeConfig().platform,
): Promise<RedisSession | null> {
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return null;
  const config = runtimeConfig();
  const idHash = digest(token);
  const redis = await getRedisClient();
  const preliminary = parseRecord(await redis.get<unknown>(sessionKey(idHash)));
  if (!preliminary || preliminary.platform !== expectedPlatform) return null;
  const raw = await redis.eval<string[], unknown>(
    touchScript,
    [
      sessionKey(idHash),
      userIndexKey(preliminary.uid),
      platformIndexKey(preliminary.platform, preliminary.uid),
    ],
    [String(Date.now()), String(config.idleTimeoutSeconds), expectedPlatform],
  );
  return parseRecord(raw);
}

const revokeScript = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 0 end
local s = cjson.decode(raw)
redis.call('DEL', KEYS[1])
redis.call('SREM', KEYS[2], s.idHash)
redis.call('SREM', KEYS[3], s.idHash)
return 1
`;

export async function revokeRedisSession(token: string) {
  if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) return false;
  const hash = digest(token);
  const redis = await getRedisClient();
  const record = parseRecord(await redis.get<unknown>(sessionKey(hash)));
  if (!record) return false;
  const result = await redis.eval<[], number>(
    revokeScript,
    [
      sessionKey(hash),
      userIndexKey(record.uid),
      platformIndexKey(record.platform, record.uid),
    ],
    [],
  );
  return Number(result) === 1;
}

const revokeAllScript = `
local hashes = redis.call('SMEMBERS', KEYS[1])
local count = 0
for _, hash in ipairs(hashes) do
  local key = 'sso:v1:session:' .. hash
  local raw = redis.call('GET', key)
  if raw then
    local s = cjson.decode(raw)
    redis.call('SREM', 'sso:v1:platform-sessions:' .. s.platform .. ':' .. s.uid, hash)
    redis.call('DEL', key)
    count = count + 1
  end
end
redis.call('DEL', KEYS[1])
return count
`;

export async function revokeAllRedisSessions(uid: string) {
  const redis = await getRedisClient();
  const result = await redis.eval<[], number>(
    revokeAllScript,
    [userIndexKey(uid)],
    [],
  );
  return Number(result);
}

export async function listRedisSessions(
  uid: string,
  platform?: string,
): Promise<PublicSession[]> {
  const redis = await getRedisClient();
  const hashes = await redis.smembers<string[]>(userIndexKey(uid));
  if (!hashes.length) return [];
  const values = await redis.mget<unknown[]>(...hashes.map(sessionKey));
  return values.flatMap((value) => {
    if (!value) return [];
    const record = parseRecord(value);
    if (!record || (platform && record.platform !== platform)) return [];
    return [
      {
        uid: record.uid,
        idHash: record.idHash,
        platform: record.platform,
        createdAt: record.createdAt,
        lastActivityAt: record.lastActivityAt,
        expiresAt: record.expiresAt,
        absoluteExpiresAt: record.absoluteExpiresAt,
        ...(record.device ? { device: record.device } : {}),
      },
    ];
  });
}

export async function revokeRedisSessionByHash(idHash: string) {
  if (!/^[a-f0-9]{64}$/.test(idHash)) return false;
  const redis = await getRedisClient();
  const record = parseRecord(await redis.get<unknown>(sessionKey(idHash)));
  if (!record) return false;
  const result = await redis.eval<[], number>(
    revokeScript,
    [
      sessionKey(idHash),
      userIndexKey(record.uid),
      platformIndexKey(record.platform, record.uid),
    ],
    [],
  );
  return Number(result) === 1;
}

export function currentSessionRuntime() {
  return runtimeConfig();
}

export function sessionCookieName(platform = runtimeConfig().platform) {
  if (platform === "broker") return "sso_session";
  if (platform === "gdg") return "gdg_session";
  return `${platform}_session`;
}

export function sessionCookieMaxAgeSeconds() {
  return runtimeConfig().maxSessionSeconds;
}
