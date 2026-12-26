import "server-only";
import { getAuth } from "firebase-admin/auth";
import { getAdminFirestore } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";

const adminRoles = new Set(["admin", "lead"]);

export async function authorizeImageKitRequest(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");
  if (!token)
    return { ok: false as const, status: 401, error: "Sign in is required." };
  try {
    const db = getAdminFirestore();
    const decoded = await getAuth().verifyIdToken(token, true);
    const [member, access] = await Promise.all([
      db.doc(`platforms/gdg/users/${decoded.uid}`).get(),
      db.doc(`platforms/gdg/userAccess/${decoded.uid}`).get(),
    ]);
    if (!member.exists && !isSuperadmin(decoded.uid))
      return {
        ok: false as const,
        status: 403,
        error: "A member profile is required.",
      };
    const role = isSuperadmin(decoded.uid)
      ? "superadmin"
      : String(access.data()?.organizations?.gdg?.role ?? "member");
    if (
      member.data()?.status === "suspended" ||
      access.data()?.organizations?.gdg?.status === "suspended"
    )
      return {
        ok: false as const,
        status: 403,
        error: "This account is suspended.",
      };
    return {
      ok: true as const,
      uid: decoded.uid,
      role,
      isAdmin: isSuperadmin(decoded.uid) || adminRoles.has(role),
    };
  } catch {
    return {
      ok: false as const,
      status: 401,
      error: "Your sign-in has expired. Sign in again.",
    };
  }
}
