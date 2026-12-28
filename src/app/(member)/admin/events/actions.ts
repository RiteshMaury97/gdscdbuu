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
  const db = getAdminFirestore();
  const existing = id
    ? await db.collection("platforms/gdg/events").doc(id).get()
    : null;
  const eventTypes = await getMasterData("event-types");
  const eventModes = await getMasterData("event-modes");
  const type =
    read(form, "type") ||
    String(existing?.data()?.type ?? eventTypes[0]?.value ?? "workshop");
  const mode =
    read(form, "mode") ||
    String(
      existing?.data()?.mode ?? eventModes[0]?.value ?? EVENT_MODE.offline,
    );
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
  if (summary.length > 160)
    throw new Error("Summary must be at most 160 characters.");
  const safeSlug = slug || `draft-${Date.now()}`;
  const parsedStart = startAt ? new Date(startAt) : null;
  const parsedEnd = endAt ? new Date(endAt) : null;
  const dbCover = cover ?? existing?.data()?.cover;
  if (status === "published" && (!parsedStart || !parsedEnd))
    throw new Error("Add start and end date and time before publishing.");
  if (
    status === "published" &&
    parsedStart &&
    parsedEnd &&
    (Number.isNaN(parsedStart.getTime()) ||
      Number.isNaN(parsedEnd.getTime()) ||
      parsedEnd <= parsedStart)
  )
    throw new Error("End date and time must be after the start.");
  if (status === "published" && !dbCover)
    throw new Error("Upload a cover image before publishing.");
  const typeIsVisible = eventTypes.some(
    (item) => item.value === type && item.on !== false,
  );
  if (!typeIsVisible && existing?.data()?.type !== type)
    throw new Error("Choose a visible event type from master data.");
  const modeIsVisible = eventModes.some(
    (item) => item.value === mode && item.on !== false,
  );
  if (!modeIsVisible && existing?.data()?.mode !== mode)
    throw new Error("Choose a visible event mode from master data.");
  const collisions = await db
    .collection("platforms/gdg/events")
    .where("slug", "==", safeSlug)
    .get();
  if (collisions.docs.some((doc) => doc.id !== id))
    throw new Error("That slug is already in use.");
  const tagsInput = read(form, "tags")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  if (tagsInput.length > 8) throw new Error("Use no more than 8 tags.");
  const tags = tagsInput;
  const capacityValue = read(form, "capacity");
  const capacity = capacityValue ? Number(capacityValue) : null;
  const validCapacity =
    capacity === null || (Number.isSafeInteger(capacity) && capacity >= 1);
  if (status === "published" && !validCapacity) {
    throw new Error("Capacity must be a positive whole number.");
  }
  const safeCapacity = validCapacity ? capacity : null;
  const registrationLink = read(form, "registrationLink");
  if (registrationLink) {
    let url: URL;
    try {
      url = new URL(registrationLink);
    } catch {
      throw new Error("Enter a valid registration link.");
    }
    if (url.protocol !== "https:")
      throw new Error("The registration link must use HTTPS.");
  }
  const accent = read(form, "accent");
  if (accent && !/^#[\da-f]{6}$/i.test(accent))
    throw new Error("Choose a valid card accent color.");
  const legacyColors: Record<string, string> = {
    "#4285f4": "blue",
    "#ea4335": "red",
    "#fbbc04": "yellow",
    "#34a853": "green",
  };
  const previousColor = String(existing?.data()?.color ?? "blue");
  const color = legacyColors[accent.toLowerCase()] ?? previousColor;
  const closesAt = read(form, "closesAt");
  if (
    status === "published" &&
    closesAt &&
    Number.isNaN(new Date(closesAt).getTime())
  )
    throw new Error("Enter a valid registration close date.");
  const data = {
    title,
    slug: safeSlug,
    summary,
    description: read(form, "description"),
    type,
    tags,
    color,
    accent: accent || "#4285f4",
    registrationLink: registrationLink || null,
    startAt:
      parsedStart && !Number.isNaN(parsedStart.getTime()) ? parsedStart : null,
    endAt: parsedEnd && !Number.isNaN(parsedEnd.getTime()) ? parsedEnd : null,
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
      capacity: safeCapacity,
      waitlist: form.get("waitlist") === "on",
      requireApproval: form.get("requireApproval") === "on",
      closesAt:
        closesAt && !Number.isNaN(new Date(closesAt).getTime())
          ? new Date(closesAt)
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
