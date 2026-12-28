import { NextResponse } from "next/server";
import { getAdminFirestore, verifyRequestUser } from "@/lib/auth/server";
import { checkRateLimit } from "@/lib/rate-limit.server";
import { requestIdentity } from "@/lib/request-security";
import { hashEmail } from "@/lib/mail/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function serialize(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === "object") {
    if (
      "toDate" in value &&
      typeof (value as { toDate?: unknown }).toDate === "function"
    )
      return (value as { toDate: () => Date }).toDate().toISOString();
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, serialize(item)]),
    );
  }
  return value;
}

export async function GET(request: Request) {
  const user = await verifyRequestUser(request);
  if (!user)
    return NextResponse.json(
      { error: "Sign in to download your data." },
      { status: 401 },
    );
  const [userAllowed, ipAllowed] = await Promise.all([
    checkRateLimit({
      prefix: "gdg:v1:profile-export-user",
      identifier: user.uid,
      maximum: 5,
      windowMs: 60 * 60_000,
      algorithm: "sliding",
    }),
    checkRateLimit({
      prefix: "gdg:v1:profile-export-ip",
      identifier: requestIdentity(request),
      maximum: 20,
      windowMs: 60 * 60_000,
      algorithm: "sliding",
    }),
  ]);
  if (!userAllowed || !ipAllowed)
    return NextResponse.json(
      { error: "Too many export requests. Try again later." },
      { status: 429, headers: { "Retry-After": "3600" } },
    );

  try {
    const db = getAdminFirestore();
    const [profile, team, registrations, certificates, subscriber] =
      await Promise.all([
        db.doc(`platforms/gdg/users/${user.uid}`).get(),
        db
          .collection("platforms/gdg/teamMembers")
          .where("uid", "==", user.uid)
          .limit(10)
          .get(),
        db
          .collectionGroup("registrations")
          .where("uid", "==", user.uid)
          .get(),
        db
          .collection("certificates")
          .where("recipientUid", "==", user.uid)
          .get(),
        user.email
          ? db
              .collection("platforms/gdg/subscribers")
              .doc(hashEmail(user.email))
              .get()
          : Promise.resolve(null),
      ]);
    if (!profile.exists)
      return NextResponse.json(
        { error: "Member profile not found." },
        { status: 404 },
      );

    const certificateData = certificates.docs.map((doc) => {
      const data = doc.data();
      return {
        certId: data.certId ?? doc.id,
        status: data.status,
        recipient: data.recipient,
        eventRecord: data.eventRecord,
        role: data.role,
        achievement: data.achievement,
        issuerRecord: data.issuerRecord,
        issuedAt: data.issuedAt,
        templateId: data.templateId,
        publicFields: data.publicFields,
        version: data.version,
      };
    });
    const subscriberData = subscriber?.exists ? subscriber.data() : undefined;
    const exportedAt = new Date().toISOString();
    const body = {
      exportedAt,
      account: {
        uid: user.uid,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      profile: profile.data(),
      teamProfiles: team.docs.map((doc) => doc.data()),
      eventRegistrations: registrations.docs.map((doc) => ({
        eventId: doc.ref.parent.parent?.id ?? null,
        ...doc.data(),
      })),
      certificates: certificateData,
      newsletter: subscriberData
        ? {
            status: subscriberData.status ?? null,
            createdAt: subscriberData.createdAt ?? null,
            updatedAt: subscriberData.updatedAt ?? null,
            subscribedAt: subscriberData.subscribedAt ?? null,
            unsubscribedAt: subscriberData.unsubscribedAt ?? null,
          }
        : null,
    };
    const filename = `gdg-dbuu-data-${exportedAt.slice(0, 10)}.json`;
    return new NextResponse(JSON.stringify(serialize(body), null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not prepare your data export." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
