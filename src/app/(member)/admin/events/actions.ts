"use server";

import { FieldValue } from "firebase-admin/firestore";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminFirestore, requireRole } from "@/lib/auth/server";
import { EVENT_MODE, slugify } from "@/lib/events";
import { getMasterData } from "@/lib/master-data.server";

function read(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}

export async function saveEvent(form: FormData) {
  const user = await requireRole(["admin", "lead"]);
  if (!user) throw new Error("You do not have permission to manage events.");
  const id = read(form, "id");
  const title = read(form, "title");
  const slug = slugify(read(form, "slug") || title);
  const summary = read(form, "summary");
  const startAt = read(form, "startAt");
  const endAt = read(form, "endAt");
  const status = read(form, "intent") === "publish" ? "published" : "draft";
  const eventTypes = await getMasterData("event-types");
  const eventModes = await getMasterData("event-modes");
  const type = read(form, "type") || eventTypes[0]?.value || "";
  const coverRaw = read(form, "cover");
  let cover: Record<string, unknown> | undefined;
  if (coverRaw) {
    try {
      cover = JSON.parse(coverRaw) as Record<string, unknown>;
    } catch {
      throw new Error("The cover image data is invalid.");
    }
  }
  if (title.length < 3 || title.length > 100)
    throw new Error("Title must be between 3 and 100 characters.");
  if (summary.length < 1 || summary.length > 160)
    throw new Error("Summary is required and must be at most 160 characters.");
  if (!slug) throw new Error("Enter a valid event slug.");
  if (!startAt || !endAt || new Date(endAt) <= new Date(startAt))
    throw new Error("End date and time must be after the start.");
  if (status === "published" && !cover)
    throw new Error("Upload a cover image before publishing.");
  const db = getAdminFirestore();
  const existing = id
    ? await db.collection("platforms/gdg/events").doc(id).get()
    : null;
  if (
    !eventTypes.some((item) => item.value === type) &&
    existing?.data()?.type !== type
  )
    throw new Error("Choose an event type from master data.");
  const mode = read(form, "mode");
  if (
    !eventModes.some((item) => item.value === mode) &&
    existing?.data()?.mode !== mode
  )
    throw new Error("Choose an event mode from master data.");
  const collisions = await db
    .collection("platforms/gdg/events")
    .where("slug", "==", slug)
    .get();
  if (collisions.docs.some((doc) => doc.id !== id))
    throw new Error("That slug is already in use.");
  const tags = read(form, "tags")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 8);
  const capacityValue = read(form, "capacity");
  const capacity = capacityValue ? Number(capacityValue) : null;
  if (capacity !== null && (!Number.isSafeInteger(capacity) || capacity < 1)) {
    throw new Error("Capacity must be a positive whole number.");
  }
  const data = {
    title,
    slug,
    summary,
    description: read(form, "description"),
    type,
    tags,
    color: read(form, "color") || "blue",
    startAt: new Date(startAt),
    endAt: new Date(endAt),
    timeZone: read(form, "timeZone") || "Asia/Kolkata",
    mode,
    venue:
      mode !== EVENT_MODE.online
        ? {
            name: read(form, "venueName"),
            address: read(form, "venueAddress"),
            mapUrl: read(form, "mapUrl"),
          }
        : FieldValue.delete(),
    online:
      mode !== EVENT_MODE.offline
        ? { platform: read(form, "platform"), url: read(form, "onlineUrl") }
        : FieldValue.delete(),
    cover: cover ?? existing?.data()?.cover ?? null,
    status,
    featured: form.get("featured") === "on",
    registration: {
      open: form.get("registrationOpen") === "on",
      capacity,
      waitlist: form.get("waitlist") === "on",
      requireApproval: form.get("requireApproval") === "on",
      closesAt: read(form, "closesAt")
        ? new Date(read(form, "closesAt"))
        : null,
    },
    counts: existing?.data()?.counts ?? {
      registered: 0,
      waitlisted: 0,
      attended: 0,
    },
    createdBy: existing?.data()?.createdBy ?? user.uid,
    createdAt: existing?.data()?.createdAt ?? FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  const ref = id
    ? db.collection("platforms/gdg/events").doc(id)
    : db.collection("platforms/gdg/events").doc();
  await ref.set(data, { merge: true });
  await db
    .collection("platforms/gdg/events")
    .doc(ref.id)
    .collection("activity")
    .add({
      action: existing
        ? status === "published"
          ? "published"
          : "edited"
        : "created",
      uid: user.uid,
      at: FieldValue.serverTimestamp(),
    });
  revalidatePath("/events");
  revalidatePath("/");
  revalidatePath("/admin/events");
  redirect(`/admin/events/${ref.id}`);
}

export async function changeEventStatus(
  id: string,
  status: "published" | "draft" | "cancelled" | "completed",
) {
  const user = await requireRole(["admin", "lead"]);
  if (!user) throw new Error("Forbidden");
  const db = getAdminFirestore();
  const ref = db.collection("platforms/gdg/events").doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Event not found");
  if (status === "published" && !snap.data()?.cover)
    throw new Error("Add a cover image before publishing.");
  await ref.update({ status, updatedAt: FieldValue.serverTimestamp() });
  await ref
    .collection("activity")
    .add({ action: status, uid: user.uid, at: FieldValue.serverTimestamp() });
  revalidatePath("/events");
  revalidatePath("/");
  revalidatePath("/admin/events");
}

export async function duplicateEvent(id: string) {
  const user = await requireRole(["admin", "lead"]);
  if (!user) throw new Error("Forbidden");
  const db = getAdminFirestore();
  const snap = await db.collection("platforms/gdg/events").doc(id).get();
  if (!snap.exists) throw new Error("Event not found");
  const value = snap.data()!;
  const ref = db.collection("platforms/gdg/events").doc();
  const copy = {
    ...value,
    title: `${value.title} (copy)`,
    slug: `${value.slug}-copy-${ref.id.slice(0, 5)}`,
    status: "draft",
    featured: false,
    startAt: null,
    endAt: null,
    counts: { registered: 0, waitlisted: 0, attended: 0 },
    createdBy: user.uid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  await ref.set(copy);
  revalidatePath("/admin/events");
  redirect(`/admin/events/${ref.id}`);
}

export async function deleteEvent(id: string) {
  const user = await requireRole(["admin", "lead"]);
  if (!user) throw new Error("Forbidden");
  const db = getAdminFirestore();
  const ref = db.collection("platforms/gdg/events").doc(id);
  const registrations = await ref.collection("registrations").limit(1).get();
  if (!registrations.empty)
    throw new Error(
      "This event has registrations. Cancel it instead of deleting it.",
    );
  await ref.delete();
  revalidatePath("/events");
  revalidatePath("/");
  revalidatePath("/admin/events");
}
