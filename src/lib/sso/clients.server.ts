import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore } from "@/lib/auth/server";
import {
  globalAuthClientPath,
  globalAuthClientsPath,
  type PlatformId,
} from "@/lib/firestore-paths";
import {
  allowedSsoScopes,
  validateRegisteredUri,
  type SsoScope,
} from "./protocol";

export type SsoClient = {
  clientId: string;
  platform: PlatformId;
  applicationName: string;
  redirectUris: string[];
  logoutRedirectUris: string[];
  active: boolean;
  scopes: SsoScope[];
};

type StoredSsoClient = SsoClient & { secretHash: string; createdBy: string; createdAt: unknown; updatedAt: unknown };
const secretHash = (secret: string) =>
  createHash("sha256").update(secret).digest("hex");
const idPattern = /^[a-z0-9](?:[a-z0-9_-]{1,62}[a-z0-9])?$/;

function uriList(value: unknown, label: string) {
  if (
    !Array.isArray(value) ||
    value.length < 1 ||
    value.length > 20 ||
    value.some((item) => typeof item !== "string")
  )
    throw new Error(`${label} must contain between 1 and 20 exact URLs.`);
  const values = [
    ...new Set(value.map((item) => validateRegisteredUri(item as string))),
  ];
  if (values.length !== value.length)
    throw new Error(`${label} contains duplicate URLs.`);
  return values;
}

function scopesList(value: unknown): SsoScope[] {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.some(
      (scope) =>
        typeof scope !== "string" ||
        !allowedSsoScopes.includes(scope as SsoScope),
    )
  )
    throw new Error("Choose approved SSO scopes.");
  const values = [...new Set(value as SsoScope[])];
  if (!values.includes("openid"))
    throw new Error("The openid scope is required.");
  return values;
}

function publicClient(data: Record<string, unknown>): SsoClient | null {
  if (
    typeof data.clientId !== "string" ||
    (data.platform !== "gdg" && data.platform !== "awsSbgl") ||
    typeof data.applicationName !== "string" ||
    !Array.isArray(data.redirectUris) ||
    !Array.isArray(data.logoutRedirectUris) ||
    typeof data.active !== "boolean" ||
    !Array.isArray(data.scopes)
  )
    return null;
  return {
    clientId: data.clientId,
    platform: data.platform,
    applicationName: data.applicationName,
    redirectUris: data.redirectUris.filter(
      (item): item is string => typeof item === "string",
    ),
    logoutRedirectUris: data.logoutRedirectUris.filter(
      (item): item is string => typeof item === "string",
    ),
    active: data.active,
    scopes: data.scopes.filter(
      (item): item is SsoScope =>
        typeof item === "string" && allowedSsoScopes.includes(item as SsoScope),
    ),
  };
}

export async function listSsoClients() {
  const snapshot = await getAdminFirestore()
    .collection(globalAuthClientsPath())
    .orderBy("clientId")
    .limit(200)
    .get();
  return snapshot.docs.flatMap((doc) => {
    const client = publicClient(doc.data());
    return client ? [client] : [];
  });
}

export async function getSsoClient(
  clientId: string,
): Promise<SsoClient | null> {
  if (!idPattern.test(clientId)) return null;
  const snapshot = await getAdminFirestore()
    .doc(globalAuthClientPath(clientId))
    .get();
  return snapshot.exists ? publicClient(snapshot.data() ?? {}) : null;
}

export async function verifySsoClientSecret(clientId: string, secret: string) {
  if (!idPattern.test(clientId) || !secret || secret.length > 256) return null;
  const snapshot = await getAdminFirestore()
    .doc(globalAuthClientPath(clientId))
    .get();
  if (!snapshot.exists) return null;
  const data = snapshot.data() as StoredSsoClient;
  const client = publicClient(data);
  if (!client?.active || typeof data.secretHash !== "string") return null;
  const actual = Buffer.from(secretHash(secret), "hex");
  const stored = Buffer.from(data.secretHash, "hex");
  if (actual.length !== stored.length || !timingSafeEqual(actual, stored))
    return null;
  return client;
}

export async function createSsoClient(
  input: {
    clientId: string;
    platform: PlatformId;
    applicationName: string;
    redirectUris: unknown;
    logoutRedirectUris: unknown;
    scopes: unknown;
  },
  actorUid: string,
) {
  if (!idPattern.test(input.clientId))
    throw new Error(
      "Client ID must be 3 to 64 lowercase letters, numbers, underscores or hyphens.",
    );
  if (input.platform !== "gdg" && input.platform !== "awsSbgl")
    throw new Error("Choose a supported platform.");
  const applicationName = input.applicationName.trim();
  if (!applicationName || applicationName.length > 100)
    throw new Error(
      "Application name is required and must be under 100 characters.",
    );
  const redirectUris = uriList(input.redirectUris, "Redirect URI list");
  const logoutRedirectUris = uriList(
    input.logoutRedirectUris,
    "Logout URI list",
  );
  const scopes = scopesList(input.scopes);
  const secret = randomBytes(32).toString("base64url");
  const ref = getAdminFirestore().doc(globalAuthClientPath(input.clientId));
  const record: StoredSsoClient = {
    clientId: input.clientId,
    platform: input.platform,
    applicationName,
    redirectUris,
    logoutRedirectUris,
    active: true,
    scopes,
    secretHash: secretHash(secret),
    createdBy: actorUid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  await ref.create(record);
  const created = publicClient(record as unknown as Record<string, unknown>);
  if (!created) throw new Error("SSO client could not be created.");
  return { client: created, secret };
}

export async function updateSsoClient(input: {
  clientId: string;
  active: boolean;
  redirectUris: unknown;
  logoutRedirectUris: unknown;
  scopes: unknown;
}) {
  const current = await getSsoClient(input.clientId);
  if (!current) throw new Error("SSO client not found.");
  const redirectUris = uriList(input.redirectUris, "Redirect URI list");
  const logoutRedirectUris = uriList(
    input.logoutRedirectUris,
    "Logout URI list",
  );
  const scopes = scopesList(input.scopes);
  await getAdminFirestore().doc(globalAuthClientPath(input.clientId)).update({
    active: input.active,
    redirectUris,
    logoutRedirectUris,
    scopes,
    updatedAt: FieldValue.serverTimestamp(),
  });
  return {
    ...current,
    active: input.active,
    redirectUris,
    logoutRedirectUris,
    scopes,
  };
}

export async function rotateSsoClientSecret(clientId: string) {
  if (!(await getSsoClient(clientId))) throw new Error("SSO client not found.");
  const secret = randomBytes(32).toString("base64url");
  await getAdminFirestore()
    .doc(globalAuthClientPath(clientId))
    .update({
      secretHash: secretHash(secret),
      updatedAt: FieldValue.serverTimestamp(),
    });
  return secret;
}
