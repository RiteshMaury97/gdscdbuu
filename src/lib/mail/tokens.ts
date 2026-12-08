import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { serverEnv } from "@/lib/env";

export type MailTokenPurpose = "confirm" | "unsubscribe" | "password-reset";
type Payload = {
  purpose: MailTokenPurpose;
  emailHash: string;
  exp: number;
  nonce: string;
};
const secret = () => {
  const value = serverEnv("NEWSLETTER_SECRET");
  if (!value || value.length < 32)
    throw new Error(
      "Set NEWSLETTER_SECRET to a random value at least 32 characters long.",
    );
  return value;
};
export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const hashEmail = (email: string) =>
  createHash("sha256").update(normalizeEmail(email)).digest("hex");
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export function createMailToken(
  purpose: MailTokenPurpose,
  emailHash: string,
  expiresMs: number,
) {
  const payload: Payload = {
    purpose,
    emailHash,
    exp: Date.now() + expiresMs,
    nonce: randomBytes(24).toString("base64url"),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret())
    .update(body)
    .digest("base64url");
  return { token: `${body}.${signature}`, payload };
}
export function verifyMailToken(
  token: string,
  purpose: MailTokenPurpose,
): Payload | null {
  try {
    const [body, supplied] = token.split(".");
    if (!body || !supplied) return null;
    const expected = createHmac("sha256", secret()).update(body).digest();
    const actual = Buffer.from(supplied, "base64url");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      return null;
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as Payload;
    if (
      payload.purpose !== purpose ||
      payload.exp < Date.now() ||
      !payload.emailHash ||
      !payload.nonce
    )
      return null;
    return payload;
  } catch {
    return null;
  }
}
