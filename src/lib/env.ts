/** Public values are inlined by Next.js at build time. */
export const clientEnv = {
  firebaseApiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  firebaseAuthDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  firebaseProjectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  firebaseMessagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  firebaseAppId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
  imageKitUrlEndpoint: process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT ?? "",
  imageKitPublicKey: process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export type ServerEnvName =
  | "IMAGEKIT_PRIVATE_KEY"
  | "FIREBASE_ADMIN_PROJECT_ID"
  | "FIREBASE_ADMIN_CLIENT_EMAIL"
  | "FIREBASE_ADMIN_PRIVATE_KEY"
  | "GMAIL_USER"
  | "GMAIL_APP_PASSWORD"
  | "NEWSLETTER_SECRET"
  | "GOOGLE_FONTS_API_KEY"
  | "NEXT_PUBLIC_SITE_URL"
  | "NODE_ENV"
  | "MAIL_FROM_NAME"
  | "MAIL_REPLY_TO"
  | "CRON_SECRET"
  | "UPSTASH_REDIS_REST_URL"
  | "UPSTASH_REDIS_REST_TOKEN"
  | "AUTH_SESSION_BACKEND"
  | "AUTH_PLATFORM_ID"
  | "AUTH_BASE_URL"
  | "AUTH_ISSUER"
  | "AUTH_SESSION_TTL_SECONDS"
  | "AUTH_IDLE_TIMEOUT_SECONDS"
  | "AUTH_MAX_SESSION_SECONDS"
  | "AUTH_CODE_TTL_SECONDS"
  | "AUTH_SESSION_SECRET"
  | "AUTH_CLIENT_ID"
  | "AUTH_CLIENT_SECRET"
  | "AUTH_REDIRECT_URI"
  | "AUTH_BROKER_URL"
  | "TRUSTED_PROXY_IP_HEADER";

export class MissingEnvError extends Error {
  constructor(readonly envName: ServerEnvName) {
    super(`Missing required environment variable: ${envName}`);
    this.name = "MissingEnvError";
  }
}

/** Call only from server code. Dynamic access avoids exposing server values. */
export function serverEnv(name: ServerEnvName): string | undefined {
  return process.env[name];
}

export function requiredServerEnv(name: ServerEnvName): string {
  const value = serverEnv(name);
  if (!value) throw new MissingEnvError(name);
  return value;
}
