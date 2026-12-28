import { NextResponse } from "next/server";
import { getAuth } from "firebase-admin/auth";
import {
  createSessionCookie,
  getAdminFirestore,
  SESSION_MAX_AGE,
  activeSessionCookieName,
} from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import {
  recordCentralActivity,
  syncGlobalIdentity,
} from "@/lib/identity.server";
import {
  currentSessionRuntime,
  createRedisSession,
  sessionCookieMaxAgeSeconds,
} from "@/lib/sso/sessions.server";
import { describeSessionDevice } from "@/lib/sso/session-policy";
import {
  listManagedSessions,
  registerFirebaseSession,
} from "@/lib/auth/server";
import { sendMail } from "@/lib/mail/send";
import { checkRateLimit } from "@/lib/rate-limit.server";
import { hasSameOrigin, requestIdentity } from "@/lib/request-security";

export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || token.length > 8192)
    return NextResponse.json(
      { error: "Sign in is required." },
      { status: 401 },
    );
  try {
    const runtime = currentSessionRuntime();
    if (runtime.platform === "broker" && runtime.backend !== "redis")
      return NextResponse.json(
        { error: "The central broker requires Redis sessions." },
        { status: 503 },
      );
    if (runtime.platform !== "broker" && runtime.backend === "redis")
      return NextResponse.json(
        { error: "Use central sign-in for this platform." },
        { status: 403 },
      );
    const db = getAdminFirestore();
    const decoded = await getAuth().verifyIdToken(token, true);
    if (runtime.platform === "gdg" && decoded.email_verified !== true) {
      return NextResponse.json(
        {
          error:
            "Verify your email address before using your GDG DBUU account.",
          code: "EMAIL_VERIFICATION_REQUIRED",
        },
        { status: 403 },
      );
    }
    const [uidAllowed, ipAllowed] = await Promise.all([
      checkRateLimit({
        prefix: "gdg:v1:auth-session-uid",
        identifier: decoded.uid,
        maximum: 30,
        windowMs: 60 * 60_000,
        algorithm: "sliding",
      }),
      checkRateLimit({
        prefix: "gdg:v1:auth-session-ip",
        identifier: requestIdentity(request),
        maximum: 120,
        windowMs: 60 * 60_000,
        algorithm: "sliding",
      }),
    ]);
    if (!uidAllowed || !ipAllowed)
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again later." },
        { status: 429, headers: { "Retry-After": "3600" } },
      );
    const profileRef =
      runtime.platform === "broker"
        ? db.doc(`globalUsers/${decoded.uid}`)
        : db.doc(`platforms/${runtime.platform}/users/${decoded.uid}`);
    let profile = await profileRef.get();
    if (
      runtime.platform === "broker" &&
      !profile.exists &&
      decoded.email_verified === true
    ) {
      await syncGlobalIdentity({
        uid: decoded.uid,
        email: String(decoded.email ?? "").slice(0, 254),
        displayName: String(decoded.name ?? "").slice(0, 100),
        photoURL: String(decoded.picture ?? "").slice(0, 2048),
        emailVerified: true,
      });
      profile = await profileRef.get();
    }
    const accessRef =
      runtime.platform === "broker"
        ? null
        : db.doc(`platforms/${runtime.platform}/userAccess/${decoded.uid}`);
    const access = accessRef ? await accessRef.get() : null;
    if (runtime.platform === "broker" && decoded.email_verified !== true) {
      return NextResponse.json(
        {
          error:
            "Verify your email before using the central authentication broker.",
        },
        { status: 403 },
      );
    }
    if (
      !profile.exists &&
      !(runtime.platform === "gdg" && isSuperadmin(decoded.uid))
    ) {
      return NextResponse.json(
        {
          error:
            "No GDG DBUU account was found. Please create an account first, then log in.",
        },
        { status: 403 },
      );
    }
    if (
      profile.data()?.status === "suspended" ||
      access?.data()?.status === "suspended" ||
      access?.data()?.organizations?.[runtime.platform]?.status === "suspended"
    ) {
      return NextResponse.json(
        { error: "This account is suspended." },
        { status: 403 },
      );
    }
    const profileData = profile.data();
    const device = describeSessionDevice(request.headers.get("user-agent"));
    const knownSessions = await listManagedSessions(
      decoded.uid,
      runtime.platform,
      "",
    );
    const newDevice = !knownSessions.some(
      (session) => session.device === device,
    );
    if (
      runtime.platform === "gdg" &&
      accessRef &&
      !access?.exists &&
      profile.exists
    ) {
      await accessRef.create({
        uid: decoded.uid,
        status: "active",
        organizations: {
          gdg: {
            role: profileData?.role ?? "member",
            status: profileData?.status ?? "active",
          },
        },
        updatedAt: profileData?.updatedAt ?? new Date(),
      });
    }
    const hasProfilePhoto =
      (typeof profileData?.photoURL === "string" &&
        profileData.photoURL.trim().length > 0) ||
      (typeof profileData?.photo?.url === "string" &&
        profileData.photo.url.trim().length > 0);
    if (profile.exists && !hasProfilePhoto && decoded.picture) {
      await profile.ref.update({ photoURL: decoded.picture });
    }
    const cookie =
      runtime.backend === "redis"
        ? (
            await createRedisSession(
              decoded.uid,
              runtime.platform,
              decoded.firebase?.sign_in_second_factor,
              device,
              decoded.auth_time * 1000,
            )
          ).cookie
        : await createSessionCookie(token);
    if (runtime.backend === "firebase")
      await registerFirebaseSession(
        cookie,
        decoded,
        runtime.platform,
        request.headers.get("user-agent"),
      );
    const name = String(
      profileData?.displayName ?? decoded.name ?? "Member",
    ).slice(0, 100);
    const email = String(profileData?.email ?? decoded.email ?? "").slice(
      0,
      254,
    );
    const photoURL = String(
      profileData?.photo?.url ?? profileData?.photoURL ?? decoded.picture ?? "",
    ).slice(0, 2048);
    try {
      await syncGlobalIdentity({
        uid: decoded.uid,
        email,
        displayName: name,
        photoURL,
        emailVerified: decoded.email_verified === true,
        platform:
          runtime.platform === "gdg" || runtime.platform === "awsSbgl"
            ? runtime.platform
            : undefined,
      });
      await recordCentralActivity({
        uid: decoded.uid,
        memberName: name,
        memberEmail: email,
        platform: runtime.platform === "awsSbgl" ? "awsSbgl" : "gdg",
        website: new URL(request.url).host,
        type: "LOGIN",
        description:
          runtime.platform === "broker"
            ? "Signed in to the central identity broker."
            : `Signed in to the ${runtime.platform} portal.`,
        correlationId: request.headers.get("x-request-id")?.slice(0, 128),
        success: true,
      });
    } catch {
      return NextResponse.json(
        { error: "Could not finish preparing your account session." },
        { status: 503 },
      );
    }
    if (newDevice) {
      const email = String(profileData?.email ?? decoded.email ?? "");
      if (email.includes("@"))
        await sendMail({
          to: email,
          subject: "New sign-in to your GDG DBUU account",
          text: `A new sign-in to your GDG on Campus DBUU account was recorded from ${device}. If this was not you, reset your password and review active sessions in Settings > Security.`,
          html: `<p>A new sign-in to your GDG on Campus DBUU account was recorded from <strong>${device}</strong>.</p><p>If this was not you, reset your password and review active sessions in Settings &gt; Security.</p>`,
        }).catch(() => undefined);
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set(activeSessionCookieName(), cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge:
        runtime.backend === "redis"
          ? sessionCookieMaxAgeSeconds()
          : SESSION_MAX_AGE / 1000,
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "Could not create a sign-in session." },
      { status: currentSessionRuntime().backend === "redis" ? 503 : 401 },
    );
  }
}
