import assert from "node:assert/strict";
import test from "node:test";
import {
  parseUpstashRestConfig,
  parseSsoRuntimeConfig,
} from "../src/lib/sso/config.ts";
import {
  initialSessionExpiry,
  renewSessionExpiry,
  sessionRedisKeys,
} from "../src/lib/sso/session-policy.ts";
import {
  createPkceChallenge,
  isRegisteredRedirectUri,
  randomOpaqueValue,
  signClientIdToken,
  validateSsoScopes,
  verifyClientIdToken,
  verifyPkceChallenge,
} from "../src/lib/sso/protocol.ts";

test("Firebase sessions remain default and Upstash credentials require HTTPS", () => {
  assert.equal(parseSsoRuntimeConfig({}).backend, "firebase");
  assert.equal(
    parseUpstashRestConfig({
      UPSTASH_REDIS_REST_URL: "https://abc-123.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "secret-test-token",
    }).url,
    "https://abc-123.upstash.io",
  );
  assert.throws(
    () =>
      parseUpstashRestConfig({
        UPSTASH_REDIS_REST_URL: "http://abc-123.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "test",
      }),
    /secure Upstash REST endpoint/,
  );
  assert.throws(
    () =>
      parseUpstashRestConfig({
        UPSTASH_REDIS_REST_URL: "https://user:pass@abc-123.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "test",
      }),
    /secure Upstash REST endpoint/,
  );
  assert.throws(
    () =>
      parseUpstashRestConfig({
        UPSTASH_REDIS_REST_URL: "https://abc-123.upstash.io",
      }),
    /URL and token are required/,
  );
});

test("runtime TTLs are ordered and HTTPS is required outside localhost", () => {
  assert.throws(
    () => parseSsoRuntimeConfig({ AUTH_BASE_URL: "http://example.com" }),
    /HTTPS/,
  );
  assert.throws(
    () =>
      parseSsoRuntimeConfig({
        AUTH_IDLE_TIMEOUT_SECONDS: "3600",
        AUTH_SESSION_TTL_SECONDS: "600",
      }),
    /ordered/,
  );
  assert.equal(
    parseSsoRuntimeConfig({ AUTH_BASE_URL: "http://localhost:3000" })
      .sessionTtlSeconds,
    43_200,
  );
});

test("Redis session expiry enforces idle and absolute lifetime and versioned keys", () => {
  assert.deepEqual(initialSessionExpiry(1_000, 60, 300), {
    expiresAt: 61_000,
    ttlMilliseconds: 60_000,
  });
  assert.deepEqual(
    renewSessionExpiry({
      now: 10_000,
      lastActivityAt: 9_000,
      absoluteExpiresAt: 200_000,
      idleTimeoutSeconds: 30,
    }),
    { expiresAt: 40_000, ttlMilliseconds: 30_000 },
  );
  assert.equal(
    renewSessionExpiry({
      now: 40_000,
      lastActivityAt: 9_000,
      absoluteExpiresAt: 200_000,
      idleTimeoutSeconds: 30,
    }),
    null,
  );
  assert.equal(
    renewSessionExpiry({
      now: 190_000,
      lastActivityAt: 189_000,
      absoluteExpiresAt: 200_000,
      idleTimeoutSeconds: 30,
    })?.expiresAt,
    200_000,
  );
  assert.deepEqual(sessionRedisKeys("hash", "uid", "gdg"), {
    record: "sso:v1:session:hash",
    userIndex: "sso:v1:user-sessions:uid",
    platformIndex: "sso:v1:platform-sessions:gdg:uid",
  });
});

test("PKCE uses S256 and rejects mismatches", () => {
  const verifier = randomOpaqueValue(48);
  const challenge = createPkceChallenge(verifier);
  assert.equal(verifyPkceChallenge(verifier, challenge, "S256"), true);
  assert.equal(verifyPkceChallenge(`${verifier}x`, challenge, "S256"), false);
  assert.equal(verifyPkceChallenge(verifier, challenge, "plain"), false);
});

test("redirect allowlist is exact and rejects wildcards and unsafe schemes", () => {
  const registered = [
    "https://gdg.example/auth/callback",
    "http://localhost:3000/cb",
  ];
  assert.equal(
    isRegisteredRedirectUri("https://gdg.example/auth/callback", registered),
    true,
  );
  assert.equal(
    isRegisteredRedirectUri(
      "https://gdg.example/auth/callback/extra",
      registered,
    ),
    false,
  );
  assert.equal(
    isRegisteredRedirectUri("https://evil.example/", registered),
    false,
  );
  assert.equal(
    isRegisteredRedirectUri("http://gdg.example/auth/callback", [
      "http://gdg.example/auth/callback",
    ]),
    false,
  );
});

test("scope validation requires openid and registered scopes", () => {
  assert.deepEqual(validateSsoScopes("openid profile", ["openid", "profile"]), [
    "openid",
    "profile",
  ]);
  assert.equal(validateSsoScopes("profile", ["openid", "profile"]), null);
  assert.equal(validateSsoScopes("openid admin", ["openid", "admin"]), null);
});

test("client ID token checks signature, issuer, audience, nonce and lifetime", () => {
  const secret = "a-client-secret-for-an-isolated-test";
  const now = 1_800_000_000;
  const token = signClientIdToken(
    {
      iss: "https://auth.example",
      sub: "uid-123",
      aud: "gdg-web",
      iat: now,
      exp: now + 300,
      nonce: "nonce-value",
    },
    secret,
  );
  const expected = {
    issuer: "https://auth.example",
    audience: "gdg-web",
    nonce: "nonce-value",
    nowSeconds: now + 10,
  };
  assert.equal(verifyClientIdToken(token, secret, expected)?.sub, "uid-123");
  assert.equal(verifyClientIdToken(token, `${secret}x`, expected), null);
  assert.equal(
    verifyClientIdToken(token, secret, { ...expected, nonce: "wrong" }),
    null,
  );
  assert.equal(
    verifyClientIdToken(token, secret, { ...expected, audience: "other" }),
    null,
  );
  assert.equal(
    verifyClientIdToken(token, secret, { ...expected, nowSeconds: now + 400 }),
    null,
  );
});
