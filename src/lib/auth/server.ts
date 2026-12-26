import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSuperadmin } from "@/lib/admin-access";
import { isSuspendedAccount } from "@/lib/invitation-policy";
import { gdgPaths } from "@/lib/firestore-paths";
import {
  clientEnv,
  MissingEnvError,
  requiredServerEnv,
  serverEnv,
} from "@/lib/env";

export const SESSION_COOKIE = "gdg_session";
const sessionMaxAge = 5 * 24 * 60 * 60 * 1000;

function getAdminApp() {
  if (getApps().length) return getApps()[0];
  const projectId =
    serverEnv("FIREBASE_ADMIN_PROJECT_ID") || clientEnv.firebaseProjectId;
  if (!projectId) throw new MissingEnvError("FIREBASE_ADMIN_PROJECT_ID");
  const clientEmail = requiredServerEnv("FIREBASE_ADMIN_CLIENT_EMAIL");
  const privateKey = requiredServerEnv("FIREBASE_ADMIN_PRIVATE_KEY").replace(
    /\\n/g,
    "\n",
  );
  return initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
  });
}

export async function createSessionCookie(idToken: string) {
  return getAuth(getAdminApp()).createSessionCookie(idToken, {
    expiresIn: sessionMaxAge,
  });
}

export async function verifyFirebaseIdToken(idToken: string) {
  return getAuth(getAdminApp()).verifyIdToken(idToken, true);
}

export async function verifySessionCookie(
  cookie?: string,
): Promise<DecodedIdToken | null> {
  if (!cookie) return null;
  try {
    return await getAuth(getAdminApp()).verifySessionCookie(cookie, true);
  } catch (error) {
    if (error instanceof MissingEnvError)
      console.error(`Missing required environment variable: ${error.envName}`);
    return null;
  }
}

export async function requireUser() {
  const requestPath = (await headers()).get("x-gdg-path") || "/dashboard";
  const token = await verifySessionCookie(
    (await cookies()).get(SESSION_COOKIE)?.value,
  );
  if (!token) redirect(`/login?next=${encodeURIComponent(requestPath)}`);
  const db = getFirestore(getAdminApp());
  const [snapshot, accessSnapshot] = await Promise.all([
    db.doc(gdgPaths.user(token.uid)).get(),
    db.doc(gdgPaths.access(token.uid)).get(),
  ]);
  const profile = snapshot.data() ?? {};
  const access = accessSnapshot.data() ?? {};
  const organizationAccess = access.organizations?.gdg;
  const role = isSuperadmin(token.uid)
    ? "admin"
    : String(organizationAccess?.role ?? "member");
  if (isSuspendedAccount(profile.status, organizationAccess?.status))
    redirect("/forbidden?suspended=1");
  const requestPathname = requestPath.split("?", 1)[0];
  if (
    profile.onboardingStatus === "profile-incomplete" &&
    requestPathname !== "/profile"
  ) {
    redirect("/profile?onboarding=required");
  }
  const lastActive = profile.lastActiveAt?.toDate?.().getTime?.() ?? 0;
  if (snapshot.exists && Date.now() - lastActive >= 24 * 60 * 60 * 1000) {
    const updated = new Date();
    await snapshot.ref.update({ lastActiveAt: updated, updatedAt: updated });
    profile.lastActiveAt = updated;
  }
  return {
    uid: token.uid,
    email: String(profile.email ?? token.email ?? ""),
    name: token.name ?? "Member",
    photoURL:
      (typeof profile.photo?.url === "string" && profile.photo.url) ||
      (typeof profile.photoURL === "string" && profile.photoURL) ||
      token.picture ||
      "",
    role,
    profile,
  };
}

export function getAdminFirestore() {
  return getFirestore(getAdminApp());
}

export async function requireRole(roles: string[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) return null;
  return user;
}

export async function verifyRequestUser(request: Request) {
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  const token = await verifySessionCookie(
    cookie ? decodeURIComponent(cookie) : undefined,
  );
  if (!token) return null;
  const db = getFirestore(getAdminApp());
  const [profile, access] = await Promise.all([
    db.doc(gdgPaths.user(token.uid)).get(),
    db.doc(gdgPaths.access(token.uid)).get(),
  ]);
  if (
    isSuspendedAccount(
      profile.data()?.status,
      access.data()?.status,
      access.data()?.organizations?.gdg?.status,
    )
  )
    return null;
  return token;
}

export const SESSION_MAX_AGE = sessionMaxAge;
