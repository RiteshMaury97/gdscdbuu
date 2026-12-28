import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export const allowedSsoScopes = ["openid", "profile", "email"] as const;
export type SsoScope = (typeof allowedSsoScopes)[number];

export function randomOpaqueValue(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function hashOpaqueValue(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function createPkceChallenge(verifier: string) {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier))
    throw new Error("PKCE verifier is invalid.");
  return createHash("sha256").update(verifier).digest("base64url");
}

export function verifyPkceChallenge(
  verifier: string,
  challenge: string,
  method: string,
) {
  if (method !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return false;
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  const expected = Buffer.from(challenge);
  const actual = Buffer.from(createPkceChallenge(verifier));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function isRegisteredRedirectUri(
  candidate: string,
  registered: readonly string[],
) {
  if (!candidate || candidate.length > 2048 || !registered.includes(candidate))
    return false;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return false;
  }
  if (url.username || url.password || url.hash || url.hostname.includes("*"))
    return false;
  return (
    url.protocol === "https:" ||
    (url.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(url.hostname))
  );
}

export function validateRegisteredUri(value: string) {
  if (
    !value ||
    value.length > 2048 ||
    value.includes("*") ||
    value.includes("#")
  )
    throw new Error(
      "Redirect URI must be exact and cannot contain wildcards or fragments.",
    );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Redirect URI must be an absolute URL.");
  }
  if (
    url.username ||
    url.password ||
    (url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname)
      ))
  )
    throw new Error(
      "Redirect URI must use HTTPS except for localhost development.",
    );
  return value;
}

export function validateSsoScopes(
  input: string,
  registered: readonly string[],
) {
  const requested = [...new Set(input.split(/\s+/).filter(Boolean))];
  if (
    !requested.includes("openid") ||
    requested.some(
      (scope) =>
        !allowedSsoScopes.includes(scope as SsoScope) ||
        !registered.includes(scope),
    )
  )
    return null;
  return requested as SsoScope[];
}

export type IdTokenClaims = {
  iss: string;
  sub: string;
  aud: string;
  iat: number;
  exp: number;
  nonce: string;
  auth_time?: number;
  amr?: string[];
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
};

export function signClientIdToken(claims: IdTokenClaims, secret: string) {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
  ).toString("base64url");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const input = `${header}.${payload}`;
  const signature = createHmac("sha256", secret)
    .update(input)
    .digest("base64url");
  return `${input}.${signature}`;
}

export function verifyClientIdToken(
  token: string,
  secret: string,
  expected: {
    issuer: string;
    audience: string;
    nonce: string;
    nowSeconds?: number;
  },
): IdTokenClaims | null {
  if (token.length > 8192) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const input = `${parts[0]}.${parts[1]}`;
  const expectedSignature = createHmac("sha256", secret).update(input).digest();
  let supplied: Buffer;
  let header: unknown;
  let claims: unknown;
  try {
    supplied = Buffer.from(parts[2], "base64url");
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (
    supplied.length !== expectedSignature.length ||
    !timingSafeEqual(supplied, expectedSignature)
  )
    return null;
  if (
    !header ||
    typeof header !== "object" ||
    (header as Record<string, unknown>).alg !== "HS256"
  )
    return null;
  if (!claims || typeof claims !== "object" || Array.isArray(claims))
    return null;
  const data = claims as Record<string, unknown>;
  const nowSeconds = expected.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (
    data.iss !== expected.issuer ||
    data.aud !== expected.audience ||
    data.nonce !== expected.nonce ||
    (data.auth_time !== undefined && typeof data.auth_time !== "number") ||
    typeof data.sub !== "string" ||
    !data.sub ||
    typeof data.exp !== "number" ||
    data.exp <= nowSeconds ||
    typeof data.iat !== "number" ||
    data.iat > nowSeconds + 60 ||
    data.exp - data.iat > 600
  )
    return null;
  if (
    data.amr !== undefined &&
    (!Array.isArray(data.amr) ||
      data.amr.some((item) => typeof item !== "string"))
  )
    return null;
  return data as unknown as IdTokenClaims;
}
