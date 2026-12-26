import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { getAdminFirestore, verifyRequestUser } from "@/lib/auth/server";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const token = await verifyRequestUser(request);
  if (!token)
    return NextResponse.json(
      { error: "Sign in to register." },
      { status: 401 },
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
      if (regSnap.exists)
        throw new Error("You already have a registration for this event.");
      const event = eventSnap.data()!;
      const now = Date.now();
      const start =
        event.startAt?.toDate?.().getTime?.() ??
        new Date(event.startAt).getTime();
      const registration = event.registration ?? {};
      if (event.status !== "published")
        throw new Error("Registration is not available.");
      if (
        registration.open === false ||
        (registration.opensAt &&
          registration.opensAt.toDate().getTime() > now) ||
        (registration.closesAt &&
          registration.closesAt.toDate().getTime() < now) ||
        start < now
      )
        throw new Error("Registration is closed.");
      const profile = userSnap.data() ?? {};
      const year = Number(profile.year) || 0;
      const email = String(token.email ?? "").toLowerCase();
      if (
        registration.eligibility === "dbuu_only" &&
        !email.endsWith("@dbuu.ac.in")
      )
        throw new Error("Only DBUU student accounts may register.");
      if (
        registration.eligibility === "restricted" &&
        ((registration.allowedYears?.length &&
          !registration.allowedYears.includes(year)) ||
          (registration.allowedBranches?.length &&
            !registration.allowedBranches.includes(profile.branch)))
      )
        throw new Error(
          "Your profile does not meet the event eligibility requirements.",
        );
      const counts = event.counts ?? {
        registered: 0,
        waitlisted: 0,
        attended: 0,
      };
      const full = Boolean(
        registration.capacity && counts.registered >= registration.capacity,
      );
      if (full && !registration.waitlist)
        throw new Error("This event is full.");
      const status = full
        ? "waitlisted"
        : registration.requireApproval
          ? "pending"
          : "registered";
      tx.create(registrationRef, {
        organizationId: "gdg",
        uid: token.uid,
        name: profile.displayName ?? token.name ?? "Member",
        email: token.email ?? "",
        enrollmentNo: profile.enrollmentNo ?? "",
        course: profile.course ?? "",
        branch: profile.branch ?? "",
        year,
        status,
        answers: {},
        registeredAt: FieldValue.serverTimestamp(),
      });
      tx.update(eventRef, {
        counts: {
          registered: counts.registered + (full ? 0 : 1),
          waitlisted: counts.waitlisted + (full ? 1 : 0),
          attended: counts.attended ?? 0,
        },
      });
      return status;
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
      const counts = event.counts ?? {
        registered: 0,
        waitlisted: 0,
        attended: 0,
      };
      const wasWaitlisted = status === "waitlisted";
      let next = {
        registered: Math.max(
          0,
          Number(counts.registered ?? 0) - (wasWaitlisted ? 0 : 1),
        ),
        waitlisted: Math.max(
          0,
          Number(counts.waitlisted ?? 0) - (wasWaitlisted ? 1 : 0),
        ),
        attended: Math.max(0, Number(counts.attended ?? 0)),
      };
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
          next = {
            ...next,
            registered: next.registered + 1,
            waitlisted: Math.max(0, next.waitlisted - 1),
          };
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
