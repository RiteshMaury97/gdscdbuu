export type SessionExpiry = { expiresAt: number; ttlMilliseconds: number };

export function initialSessionExpiry(
  now: number,
  sessionTtlSeconds: number,
  maxSessionSeconds: number,
): SessionExpiry {
  const absoluteExpiresAt = now + maxSessionSeconds * 1000;
  const expiresAt = Math.min(absoluteExpiresAt, now + sessionTtlSeconds * 1000);
  return { expiresAt, ttlMilliseconds: Math.max(0, expiresAt - now) };
}

export function renewSessionExpiry(input: {
  now: number;
  lastActivityAt: number;
  absoluteExpiresAt: number;
  idleTimeoutSeconds: number;
}): SessionExpiry | null {
  if (
    input.absoluteExpiresAt <= input.now ||
    input.lastActivityAt + input.idleTimeoutSeconds * 1000 <= input.now
  )
    return null;
  const expiresAt = Math.min(
    input.absoluteExpiresAt,
    input.now + input.idleTimeoutSeconds * 1000,
  );
  return { expiresAt, ttlMilliseconds: Math.max(0, expiresAt - input.now) };
}

export function sessionRedisKeys(
  idHash: string,
  uid: string,
  platform: string,
) {
  return {
    record: `sso:v1:session:${idHash}`,
    userIndex: `sso:v1:user-sessions:${uid}`,
    platformIndex: `sso:v1:platform-sessions:${platform}:${uid}`,
  };
}
