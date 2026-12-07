import { isSuperadmin } from "@/lib/admin-access";
import { clientEnv } from "@/lib/env";

const adminRoles = new Set(["admin", "lead"]);

export async function authorizeImageKitRequest(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");
  if (!token)
    return { ok: false as const, status: 401, error: "Sign in is required." };
  const key = clientEnv.firebaseApiKey;
  const projectId = clientEnv.firebaseProjectId;
  if (!key || !projectId)
    return {
      ok: false as const,
      status: 500,
      error: "Firebase server configuration is missing.",
    };
  const identity = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      cache: "no-store",
    },
  );
  if (!identity.ok)
    return {
      ok: false as const,
      status: 401,
      error: "Your sign-in has expired. Sign in again.",
    };
  const identityData = (await identity.json()) as {
    users?: { localId: string }[];
  };
  const uid = identityData.users?.[0]?.localId;
  if (!uid)
    return {
      ok: false as const,
      status: 401,
      error: "Could not verify your sign-in.",
    };
  const profile = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
    {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
    },
  );
  if (!profile.ok && !isSuperadmin(uid))
    return {
      ok: false as const,
      status: 403,
      error: "A member profile is required.",
    };
  const profileData = profile.ok
    ? ((await profile.json()) as {
        fields?: {
          role?: { stringValue?: string };
          status?: { stringValue?: string };
        };
      })
    : undefined;
  const role = isSuperadmin(uid)
    ? "superadmin"
    : (profileData?.fields?.role?.stringValue ?? "member");
  if (profileData?.fields?.status?.stringValue === "suspended")
    return {
      ok: false as const,
      status: 403,
      error: "This account is suspended.",
    };
  return {
    ok: true as const,
    uid,
    role,
    isAdmin: isSuperadmin(uid) || adminRoles.has(role),
  };
}
