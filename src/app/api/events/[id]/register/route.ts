import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { getAdminFirestore, verifyRequestUser } from "@/lib/auth/server";
import {
  assertRegistrationIsNew,
  decideEventRegistration,
  decrementRegistrationCounts,
  promoteWaitlistedCount,
  type RegistrationPolicyEvent,
} from "@/lib/event-registration-policy";
import { checkRateLimit } from "@/lib/rate-limit.server";
import { hasSameOrigin, requestIdentity } from "@/lib/request-security";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  const token = await verifyRequestUser(request);
  if (!token)
    return NextResponse.json(
      { error: "Sign in to register." },
      { status: 401 },
    );
  const [memberAllowed, ipAllowed] = await Promise.all([
    checkRateLimit({
      prefix: "gdg:v1:event-registration-member",
      identifier: token.uid,
      maximum: 12,
      windowMs: 60_000,
      algorithm: "sliding",
    }),
    checkRateLimit({
      prefix: "gdg:v1:event-registration-ip",
      identifier: requestIdentity(request),
      maximum: 80,
      windowMs: 60_000,
      algorithm: "sliding",
    }),
  ]);
  if (!memberAllowed || !ipAllowed)
    return NextResponse.json(
      { error: "Too many registration requests. Please try again shortly." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  const { id } = await params;
  const db = getAdminFirestore();
  const eventRef = db.collection("platforms/gdg/events").doc(id);
  const registrationRef = eventRef.collection("registrations").doc(token.uid);
  try {
    const result = await db.runTransaction(async (tx) => {
      const [eventSnap, regSnap, userSnap] = await Promise.all([
        tx.get(eventRef),
        tx.get(registrationRef),
        tx.get(db.collection("platforms/gdg/users").doc(token.uid)),
      ]);
      if (!eventSnap.exists) throw new Error("Event not found.");
      assertRegistrationIsNew(regSnap.exists);
      const event = eventSnap.data()!;
      const profile = userSnap.data() ?? {};
      const year = Number(profile.year) || 0;
      const decision = decideEventRegistration({
        event: event as RegistrationPolicyEvent,
        email: String(token.email ?? ""),
        profile: { year, branch: profile.branch },
        now: Date.now(),
      });
      tx.create(registrationRef, {
        organizationId: "gdg",
        uid: token.uid,
        name: profile.displayName ?? token.name ?? "Member",
        email: token.email ?? "",
        enrollmentNo: profile.enrollmentNo ?? "",
        course: profile.course ?? "",
        branch: profile.branch ?? "",
        year,
        status: decision.status,
        answers: {},
        registeredAt: FieldValue.serverTimestamp(),
      });
      tx.update(eventRef, {
        counts: decision.counts,
      });
      return decision.status;
    });
    return NextResponse.json({ status: result });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Registration failed.",
      },
      { status: 400 },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  const token = await verifyRequestUser(request);
  if (!token)
    return NextResponse.json(
      { error: "Sign in to manage your registration." },
      { status: 401 },
    );
  const { id } = await params;
  const db = getAdminFirestore();
  const eventRef = db.collection("platforms/gdg/events").doc(id);
  const ownRef = eventRef.collection("registrations").doc(token.uid);
  try {
    await db.runTransaction(async (tx) => {
      const [eventSnap, ownSnap] = await Promise.all([
        tx.get(eventRef),
        tx.get(ownRef),
      ]);
      if (!eventSnap.exists || !ownSnap.exists)
        throw new Error("Registration not found.");
      const status = String(ownSnap.data()?.status ?? "");
      if (["cancelled", "rejected"].includes(status))
        throw new Error("This registration is already inactive.");
      if (["attended", "no_show"].includes(status))
        throw new Error("An attendance record cannot be cancelled.");
      const event = eventSnap.data()!;
      const wasWaitlisted = status === "waitlisted";
      let next = decrementRegistrationCounts(event.counts ?? {}, status);
      let promoted: { ref: typeof ownRef } | undefined;
      if (
        !wasWaitlisted &&
        event.registration?.waitlist &&
        next.waitlisted > 0
      ) {
        const waiting = await tx.get(
          eventRef
            .collection("registrations")
            .where("status", "==", "waitlisted")
            .orderBy("registeredAt", "asc")
            .limit(1),
        );
        if (!waiting.empty) {
          promoted = waiting.docs[0];
          next = promoteWaitlistedCount(next);
        }
      }
      tx.update(ownRef, {
        status: "cancelled",
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (promoted)
        tx.update(promoted.ref, {
          status: event.registration.requireApproval ? "pending" : "registered",
          promotedAt: FieldValue.serverTimestamp(),
        });
      tx.update(eventRef, {
        counts: next,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
    return NextResponse.json({ status: "cancelled" });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not cancel registration.",
      },
      { status: 400 },
    );
  }
}
