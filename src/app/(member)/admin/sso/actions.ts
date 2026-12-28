"use server";
import { revalidatePath } from "next/cache";
import {
  requireRecentRole,
  getAdminFirestore,
} from "@/lib/auth/server";
import { serverEnv } from "@/lib/env";
import { isSuperadmin } from "@/lib/admin-access";
import { recordCentralActivity } from "@/lib/identity.server";
import {
  createSsoClient,
  rotateSsoClientSecret,
  updateSsoClient,
} from "@/lib/sso/clients.server";
import {
  listRedisSessions,
  revokeRedisSessionByHash,
  revokeAllRedisSessions,
} from "@/lib/sso/sessions.server";

async function requireSuperadmin() {
  const user = await requireRecentRole(["admin"]);
  if (!user) throw new Error("Admin access is required.");
  if (!isSuperadmin(user.uid)) throw new Error("Superadmin access required.");
  return user;
}
function parseLines(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}
function parseScopes(value: FormDataEntryValue | null) {
  return String(value ?? "openid profile email")
    .split(/[\s,]+/)
    .filter(Boolean);
}

export async function createClientAction(
  _previous: { error?: string; secret?: string } | undefined,
  form: FormData,
) {
  try {
    const actor = await requireSuperadmin();
    const result = await createSsoClient(
      {
        clientId: String(form.get("clientId") ?? "").trim(),
        platform: String(form.get("platform")) as "gdg" | "awsSbgl",
        applicationName: String(form.get("applicationName") ?? ""),
        redirectUris: parseLines(form.get("redirectUris")),
        logoutRedirectUris: parseLines(form.get("logoutRedirectUris")),
        scopes: parseScopes(form.get("scopes")),
      },
      actor.uid,
    );
    await recordCentralActivity({
      uid: actor.uid,
      platform: "gdg",
      website: serverEnv("AUTH_BASE_URL") ?? "http://localhost:3000",
      type: "SSO_CLIENT_CREATED",
      description: "A platform SSO client was registered.",
      targetType: "sso_client",
      targetId: result.client.clientId,
      success: true,
    });
    revalidatePath("/admin/sso");
    return { secret: result.secret };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Client could not be created.",
    };
  }
}

export async function updateClientAction(form: FormData) {
  const actor = await requireSuperadmin();
  const clientId = String(form.get("clientId") ?? "");
  const updated = await updateSsoClient({
    clientId,
    active: form.get("active") === "on",
    redirectUris: parseLines(form.get("redirectUris")),
    logoutRedirectUris: parseLines(form.get("logoutRedirectUris")),
    scopes: parseScopes(form.get("scopes")),
  });
  await recordCentralActivity({
    uid: actor.uid,
    platform: "gdg",
    website: serverEnv("AUTH_BASE_URL") ?? "http://localhost:3000",
    type: "SSO_CLIENT_UPDATED",
    description: "SSO client configuration was updated.",
    targetType: "sso_client",
    targetId: clientId,
    success: true,
  });
  revalidatePath("/admin/sso");
  void updated;
}

export async function rotateClientSecretAction(
  _previous: { error?: string; secret?: string; clientId?: string } | undefined,
  form: FormData,
) {
  try {
    const actor = await requireSuperadmin();
    const clientId = String(form.get("clientId") ?? "");
    const secret = await rotateSsoClientSecret(clientId);
    await recordCentralActivity({
      uid: actor.uid,
      platform: "gdg",
      website: serverEnv("AUTH_BASE_URL") ?? "http://localhost:3000",
      type: "SSO_CLIENT_SECRET_ROTATED",
      description: "An SSO client secret was rotated.",
      targetType: "sso_client",
      targetId: clientId,
      success: true,
    });
    revalidatePath("/admin/sso");
    return { secret, clientId };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Secret could not be rotated.",
    };
  }
}

export async function getSessionsAction(form: FormData) {
  await requireSuperadmin();
  const term = String(form.get("term") ?? "")
    .trim()
    .slice(0, 254);
  const platform = String(form.get("platform") ?? "");
  if (!term) return [];
  const db = getAdminFirestore();
  const byUid = await db.doc(`globalUsers/${term}`).get();
  const byEmail = byUid.exists
    ? null
    : await db
        .collection("globalUsers")
        .where("email", "==", term.toLowerCase())
        .limit(2)
        .get();
  const uid = byUid.exists
    ? byUid.id
    : byEmail?.docs.length === 1
      ? byEmail.docs[0].id
      : "";
  if (!uid) return [];
  const identity = byUid.exists ? byUid.data() : byEmail?.docs[0].data();
  const sessions = await listRedisSessions(uid, platform || undefined);
  return sessions.map((session) => ({
    ...session,
    name: String(identity?.displayName ?? ""),
    email: String(identity?.email ?? term),
  }));
}

export async function revokeSessionAction(form: FormData) {
  const actor = await requireSuperadmin();
  const idHash = String(form.get("idHash") ?? "");
  const revoked = await revokeRedisSessionByHash(idHash);
  if (revoked)
    await recordCentralActivity({
      uid: actor.uid,
      platform: "gdg",
      website: serverEnv("AUTH_BASE_URL") ?? "http://localhost:3000",
      type: "SSO_SESSION_REVOKED",
      description: "A session was revoked by a superadmin.",
      targetType: "session",
      targetId: idHash.slice(0, 16),
      success: true,
    });
  revalidatePath("/admin/sso");
  void revoked;
}

export async function revokeAllSessionsAction(form: FormData) {
  const actor = await requireSuperadmin();
  const uid = String(form.get("uid") ?? "");
  const count = await revokeAllRedisSessions(uid);
  await recordCentralActivity({
    uid: actor.uid,
    platform: "gdg",
    website: serverEnv("AUTH_BASE_URL") ?? "http://localhost:3000",
    type: "SSO_SESSION_REVOKED",
    description: `Superadmin revoked ${count} sessions for a member.`,
    targetType: "member",
    targetId: uid,
    targetMemberUid: uid,
    success: true,
  });
  revalidatePath("/admin/sso");
  void count;
}
