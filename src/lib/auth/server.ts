import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSuperadmin } from "@/lib/admin-access";
import { isSuspendedAccount } from "@/lib/invitation-policy";
import {
  documentAcceptanceId,
  shouldRestrictMemberForDocuments,
} from "@/lib/team-documents";
import { globalIdentityPath } from "@/lib/firestore-paths";
import {
  clientEnv,
  MissingEnvError,
  requiredServerEnv,
  serverEnv,
} from "@/lib/env";
import {
  currentSessionRuntime,
  sessionCookieName,
  verifyRedisSession,
} from "@/lib/sso/sessions.server";

export const SESSION_COOKIE = "gdg_session";
const sessionMaxAge = 5 * 24 * 60 * 60 * 1000;

export function activeSessionCookieName() {
  return sessionCookieName(currentSessionRuntime().platform);
}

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
  if (currentSessionRuntime().backend === "redis") {
    try {
      const session = await verifyRedisSession(
        cookie,
        currentSessionRuntime().platform,
      );
      if (!session) return null;
      const identity = await getAdminFirestore()
        .doc(globalIdentityPath(session.uid))
        .get();
      if (!identity.exists) return null;
      const data = identity.data() ?? {};
      if (data.status === "suspended") return null;
      return {
        uid: session.uid,
        email: typeof data.email === "string" ? data.email : undefined,
        name:
          typeof data.displayName === "string" ? data.displayName : undefined,
        picture: typeof data.photoURL === "string" ? data.photoURL : undefined,
        email_verified: data.emailVerified === true,
        auth_time: Math.floor(session.createdAt / 1000),
        iat: Math.floor(session.createdAt / 1000),
        exp: Math.floor(session.expiresAt / 1000),
      } as unknown as DecodedIdToken;
    } catch {
      console.error("Redis session verification failed closed.");
      return null;
    }
  }
  try {
    return await getAuth(getAdminApp()).verifySessionCookie(cookie, true);
  } catch (error) {
    if (error instanceof MissingEnvError)
      console.error(`Missing required environment variable: ${error.envName}`);
    return null;
  }
}

export async function requireUser() {
  const runtime = currentSessionRuntime();
  const requestPath = (await headers()).get("x-gdg-path") || "/dashboard";
  const token = await verifySessionCookie(
    (await cookies()).get(activeSessionCookieName())?.value,
  );
  if (!token)
    redirect(
      runtime.backend === "redis" && runtime.platform !== "broker"
        ? `/api/sso/start?next=${encodeURIComponent(requestPath)}`
        : `/login?next=${encodeURIComponent(requestPath)}`,
    );
  const db = getFirestore(getAdminApp());
  const identityRef = db.doc(globalIdentityPath(token.uid));
  const profileRef =
    runtime.platform === "broker"
      ? identityRef
      : db.doc(`platforms/${runtime.platform}/users/${token.uid}`);
  const accessRef =
    runtime.platform === "broker"
      ? null
      : db.doc(`platforms/${runtime.platform}/userAccess/${token.uid}`);
  const [snapshot, accessSnapshot] = await Promise.all([
    profileRef.get(),
    accessRef?.get() ?? Promise.resolve(null),
  ]);
  const profile = snapshot.data() ?? {};
  const access = accessSnapshot?.data() ?? {};
  const organizationAccess = access.organizations?.[runtime.platform];
  if (
    runtime.backend === "redis" &&
    runtime.platform !== "broker" &&
    !snapshot.exists
  )
    redirect("/forbidden");
  const role =
    runtime.platform === "gdg" && isSuperadmin(token.uid)
      ? "admin"
      : String(organizationAccess?.role ?? "member");
  if (isSuspendedAccount(profile.status, organizationAccess?.status))
    redirect("/forbidden?suspended=1");
  const requestPathname = requestPath.split("?", 1)[0];
  if (
    runtime.platform === "gdg" &&
    profile.onboardingStatus === "profile-incomplete" &&
    requestPathname !== "/profile"
  ) {
    redirect("/profile?onboarding=required");
  }
  if (
    runtime.platform === "gdg" &&
    !isSuperadmin(token.uid) &&
    profile.onboardingStatus !== "profile-incomplete"
  ) {
    const [legalSnapshot, offerSnapshot] = await Promise.all([
      db.collection("platforms/gdg/legalDocuments").get(),
      db
        .collection("platforms/gdg/offerLetters")
        .where("memberUid", "==", token.uid)
        .limit(200)
        .get(),
    ]);
    const requiredRefs = legalSnapshot.docs
      .filter((document) => {
        const data = document.data();
        return (
          data.required === true &&
          data.active !== false &&
          Boolean(data.publishedVersionId)
        );
      })
      .map((document) =>
        db
          .collection("platforms/gdg/documentAcceptances")
          .doc(
            documentAcceptanceId(
              token.uid,
              "legal",
              document.id,
              String(document.data().publishedVersionId),
            ),
          ),
      );
    const pendingOfferRefs = offerSnapshot.docs
      .filter((document) => document.data().status === "pending")
      .map((document) =>
        db
          .collection("platforms/gdg/offerLetterAcceptances")
          .doc(
            documentAcceptanceId(
              token.uid,
              "offer-letter",
              document.id,
              String(document.data().version ?? 1),
            ),
          ),
      );
    const acceptanceRefs = [...requiredRefs, ...pendingOfferRefs];
    if (acceptanceRefs.length) {
      const acceptances = await db.getAll(...acceptanceRefs);
      const hasPendingConsent = acceptances.some(
        (acceptance) => !acceptance.exists,
      );
      if (
        shouldRestrictMemberForDocuments({
          superadmin: isSuperadmin(token.uid),
          profileIncomplete: false,
          hasPendingConsent,
          pathname: requestPathname,
        })
      )
        redirect("/team/documents?required=1");
    }
  }
  const lastActive = profile.lastActiveAt?.toDate?.().getTime?.() ?? 0;
  if (
    snapshot.exists &&
    runtime.platform !== "broker" &&
    Date.now() - lastActive >= 24 * 60 * 60 * 1000
  ) {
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
  const runtime = currentSessionRuntime();
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${activeSessionCookieName()}=`))
    ?.slice(activeSessionCookieName().length + 1);
  const token = await verifySessionCookie(
    cookie,
  );
  if (!token) return null;
  const db = getFirestore(getAdminApp());
  const [profile, access] = await Promise.all([
    runtime.platform === "broker"
      ? db.doc(globalIdentityPath(token.uid)).get()
      : db.doc(`platforms/${runtime.platform}/users/${token.uid}`).get(),
    runtime.platform === "broker"
      ? Promise.resolve(null)
      : db.doc(`platforms/${runtime.platform}/userAccess/${token.uid}`).get(),
  ]);
  if (
    (runtime.backend === "redis" &&
      runtime.platform !== "broker" &&
      !profile.exists) ||
    isSuspendedAccount(
      profile.data()?.status,
      access?.data()?.status,
      access?.data()?.organizations?.[runtime.platform]?.status,
    )
  )
    return null;
  return token;
}

export const SESSION_MAX_AGE = sessionMaxAge;
