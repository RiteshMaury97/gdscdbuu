import "server-only";
import { createHash } from "node:crypto";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import {
  FieldValue,
  getFirestore,
  Timestamp,
} from "firebase-admin/firestore";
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
  hasSecondFactor,
  isRecentAuthentication,
  requiresAdminMfa,
} from "@/lib/auth/security-policy";
import {
  clientEnv,
  MissingEnvError,
  requiredServerEnv,
  serverEnv,
} from "@/lib/env";
import {
  currentSessionRuntime,
  revokeAllRedisSessions,
  revokeRedisSessionByHash,
  listRedisSessions,
  sessionCookieName,
  verifyRedisSession,
} from "@/lib/sso/sessions.server";
import { describeSessionDevice } from "@/lib/sso/session-policy";

export type ManagedSession = {
  idHash: string;
  uid: string;
  platform: string;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  device: string;
  mfaEnabled: boolean;
  current: boolean;
};

const sessionHash = (cookie: string) =>
  createHash("sha256").update(cookie).digest("hex");

export function getSessionCookieHash(cookie: string) {
  return sessionHash(cookie);
}

function millis(value: unknown, fallback: number) {
  if (value instanceof Date) return value.getTime();
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof value.toMillis === "function"
  )
    return (value.toMillis as () => number)();
  return fallback;
}

function firebaseSessionRef(platform: string, idHash: string) {
  return getAdminFirestore().doc(`platforms/${platform}/sessions/${idHash}`);
}

export async function registerFirebaseSession(
  cookie: string,
  token: DecodedIdToken,
  platform: string,
  userAgent?: string | null,
) {
  const now = Date.now();
  const idHash = sessionHash(cookie);
  await firebaseSessionRef(platform, idHash).set({
    uid: token.uid,
    platform,
    createdAt: Timestamp.fromMillis(token.iat * 1000),
    lastActivityAt: FieldValue.serverTimestamp(),
    expiresAt: Timestamp.fromMillis(token.exp * 1000),
    device: describeSessionDevice(userAgent),
    mfaEnabled: hasSecondFactor(token.firebase?.sign_in_second_factor),
    revoked: false,
    updatedAt: Timestamp.fromMillis(now),
  });
}

async function verifyFirebaseSessionRecord(
  cookie: string,
  token: DecodedIdToken,
  platform: string,
  userAgent?: string | null,
) {
  const ref = firebaseSessionRef(platform, sessionHash(cookie));
  let snapshot = await ref.get();
  if (!snapshot.exists) {
    try {
      await registerFirebaseSession(cookie, token, platform, userAgent);
    } catch {
      // A concurrent first request may have created this session record.
    }
    snapshot = await ref.get();
  }
  const record = snapshot.data();
  if (!record || record.uid !== token.uid || record.revoked === true) return false;
  const lastActivityAt = millis(record.lastActivityAt, 0);
  if (Date.now() - lastActivityAt >= 5 * 60_000) {
    await ref.update({
      lastActivityAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  return true;
}

export async function listManagedSessions(
  uid: string,
  platform: string,
  currentIdHash: string,
): Promise<ManagedSession[]> {
  const runtime = currentSessionRuntime();
  if (runtime.backend === "redis") {
    return (await listRedisSessions(uid, platform)).map((session) => ({
      idHash: session.idHash,
      uid: session.uid,
      platform: session.platform,
      createdAt: session.createdAt,
      lastActivityAt: session.lastActivityAt,
      expiresAt: session.expiresAt,
      device: session.device ?? "Unknown device",
      mfaEnabled: hasSecondFactor(session.secondFactor),
      current: session.idHash === currentIdHash,
    }));
  }
  const snapshot = await getAdminFirestore()
    .collection(`platforms/${platform}/sessions`)
    .where("uid", "==", uid)
    .limit(100)
    .get();
  return snapshot.docs
    .filter(
      (document) =>
        document.data().revoked !== true &&
        millis(document.data().expiresAt, 0) > Date.now(),
    )
    .map((document) => {
      const data = document.data();
      return {
        idHash: document.id,
        uid,
        platform,
        createdAt: millis(data.createdAt, 0),
        lastActivityAt: millis(data.lastActivityAt, 0),
        expiresAt: millis(data.expiresAt, 0),
        device: String(data.device ?? "Unknown device"),
        mfaEnabled: data.mfaEnabled === true,
        current: document.id === currentIdHash,
      };
    })
    .sort((left, right) => right.lastActivityAt - left.lastActivityAt);
}

export async function revokeManagedSession(
  uid: string,
  platform: string,
  idHash: string,
) {
  if (!/^[a-f0-9]{64}$/.test(idHash)) return false;
  if (currentSessionRuntime().backend === "redis") {
    const sessions = await listRedisSessions(uid, platform);
    if (!sessions.some((session) => session.idHash === idHash)) return false;
    return revokeRedisSessionByHash(idHash);
  }
  const ref = firebaseSessionRef(platform, idHash);
  const snapshot = await ref.get();
  if (!snapshot.exists || snapshot.data()?.uid !== uid) return false;
  await ref.update({
    revoked: true,
    revokedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return true;
}

export async function revokeAllManagedSessions(uid: string, platform: string) {
  if (currentSessionRuntime().backend === "redis")
    return revokeAllRedisSessions(uid);
  const collection = getAdminFirestore().collection(
    `platforms/${platform}/sessions`,
  );
  const snapshot = await collection.where("uid", "==", uid).get();
  for (let offset = 0; offset < snapshot.docs.length; offset += 450) {
    const batch = getAdminFirestore().batch();
    for (const document of snapshot.docs.slice(offset, offset + 450))
      batch.update(document.ref, {
        revoked: true,
        revokedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    await batch.commit();
  }
  await getAuth(getAdminApp()).revokeRefreshTokens(uid);
  return snapshot.size;
}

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
  userAgent?: string | null,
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
        firebase: {
          sign_in_provider: "custom",
          identities: {},
          ...(session.secondFactor
            ? { sign_in_second_factor: session.secondFactor }
            : {}),
        },
        auth_time: Math.floor((session.authTime ?? session.createdAt) / 1000),
        iat: Math.floor(session.createdAt / 1000),
        exp: Math.floor(session.expiresAt / 1000),
      } as unknown as DecodedIdToken;
    } catch {
      console.error("Redis session verification failed closed.");
      return null;
    }
  }
  try {
    const token = await getAuth(getAdminApp()).verifySessionCookie(cookie, true);
    const runtime = currentSessionRuntime();
    if (
      runtime.platform === "broker" ||
      !(await verifyFirebaseSessionRecord(
        cookie,
        token,
        runtime.platform,
        userAgent,
      ))
    )
      return null;
    return token;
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
    (await headers()).get("user-agent"),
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
      ? "superadmin"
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
    const offerSnapshot = await db
      .collection("platforms/gdg/offerLetters")
      .where("memberUid", "==", token.uid)
      .limit(200)
      .get();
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
    const acceptanceRefs = pendingOfferRefs;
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
    authTime: token.auth_time,
    secondFactor: token.firebase?.sign_in_second_factor,
    profile,
  };
}

export function getAdminFirestore() {
  return getFirestore(getAdminApp());
}

export async function requireRole(roles: string[]) {
  const user = await requireUser();
  if (
    !roles.includes(user.role) &&
    !(user.role === "superadmin" && roles.includes("admin"))
  )
    return null;
  return user;
}

export async function requireRecentRole(roles: string[]) {
  const user = await requireRole(roles);
  if (!user) return null;
  const requestPath = (await headers()).get("x-gdg-path") || "/dashboard";
  const needsStepUp =
    !isRecentAuthentication(user.authTime) ||
    (requiresAdminMfa(user.role) && !hasSecondFactor(user.secondFactor));
  if (needsStepUp)
    redirect(
      `/settings/security?stepUp=required&returnTo=${encodeURIComponent(requestPath)}`,
    );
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
    request.headers.get("user-agent"),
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
