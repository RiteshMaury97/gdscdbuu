"use server";
import { FieldValue } from "firebase-admin/firestore";
import { revalidatePath } from "next/cache";
import { getAdminFirestore, requireRole } from "@/lib/auth/server";
export async function setRegistrationStatus(
  eventId: string,
  uid: string,
  status: string,
) {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) throw new Error("Forbidden");
  const db = getAdminFirestore();
  const eventRef = db.collection("platforms/gdg/events").doc(eventId);
  const regRef = eventRef.collection("registrations").doc(uid);
  const userRef = db.collection("platforms/gdg/users").doc(uid);
  await db.runTransaction(async (tx) => {
    const [event, reg] = await Promise.all([tx.get(eventRef), tx.get(regRef)]);
    if (!event.exists || !reg.exists)
      throw new Error("Registration not found.");
    const before = String(reg.data()?.status ?? "");
    const counts = event.data()?.counts ?? {
      registered: 0,
      waitlisted: 0,
      attended: 0,
    };
    const update: Record<string, unknown> = {
      status,
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (status === "attended") {
      update.checkedInAt = FieldValue.serverTimestamp();
      update.checkedInBy = actor.uid;
      tx.set(
        userRef,
        { eventsAttended: FieldValue.arrayUnion(eventId) },
        { merge: true },
      );
    }
    if (before === "attended" && status !== "attended")
      tx.set(
        userRef,
        { eventsAttended: FieldValue.arrayRemove(eventId) },
        { merge: true },
      );
    const change = (key: string, delta: number) =>
      Math.max(0, (Number(counts[key]) || 0) + delta);
    const registeredStatuses = [
      "registered",
      "pending",
      "approved",
      "attended",
    ];
    const nextCounts = {
      registered: change(
        "registered",
        (registeredStatuses.includes(status) ? 1 : 0) -
          (registeredStatuses.includes(before) ? 1 : 0),
      ),
      waitlisted: change(
        "waitlisted",
        (status === "waitlisted" ? 1 : 0) - (before === "waitlisted" ? 1 : 0),
      ),
      attended: change(
        "attended",
        (status === "attended" ? 1 : 0) - (before === "attended" ? 1 : 0),
      ),
    };
    tx.update(regRef, update);
    tx.update(eventRef, {
      counts: nextCounts,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  revalidatePath(`/admin/events/${eventId}/registrations`);
  revalidatePath("/my-events");
}
