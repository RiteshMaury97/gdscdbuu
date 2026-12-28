"use server";

import { FieldValue } from "firebase-admin/firestore";
import { revalidatePath } from "next/cache";
import { getAdminFirestore, requireRole } from "@/lib/auth/server";
import { gdgPaths } from "@/lib/firestore-paths";
import {
  isMasterDataCategory,
  masterDataCategories,
  type MasterDataCategory,
  type MasterDataItem,
} from "@/lib/master-data";
import { EVENT_MODES } from "@/lib/events";

export async function saveMasterData(
  categoryValue: string,
  submitted: MasterDataItem[],
) {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) throw new Error("Admin or lead access is required.");
  if (!isMasterDataCategory(categoryValue))
    return { success: false as const, error: "Unknown master data list." };
  const category: MasterDataCategory = categoryValue;
  if (!Array.isArray(submitted) || submitted.length > 100)
    return { success: false as const, error: "Use no more than 100 values." };
  if (!submitted.length)
    return {
      success: false as const,
      error: "Keep at least one value in this list.",
    };
  if (
    submitted.some(
      (item) => !item || typeof item !== "object" || Array.isArray(item),
    )
  )
    return {
      success: false as const,
      error: "Master data options must be valid records.",
    };
  const items = submitted.map((item) => ({
    value: String(item.value ?? "")
      .trim()
      .slice(0, 80),
    label: String(item.label ?? "")
      .trim()
      .slice(0, 80),
    ...(category === "profile-interests" ||
    category === "team-groups" ||
    category === "event-modes" ||
    category === "event-types"
      ? { on: item.on !== false }
      : {}),
  }));
  if (items.some((item) => !item.value || !item.label))
    return {
      success: false as const,
      error: "Every option needs both a value and a display label.",
    };
  const normalized = items.map((item) => item.value.toLowerCase());
  if (new Set(normalized).size !== normalized.length)
    return {
      success: false as const,
      error: "Option values must be unique, ignoring letter case.",
    };
  if (
    (category === "profile-interests" ||
      category === "team-groups" ||
      category === "event-modes" ||
      category === "event-types") &&
    new Set(items.map((item) => item.label.toLowerCase())).size !== items.length
  )
    return {
      success: false as const,
      error: "Profile interest labels must be unique, ignoring letter case.",
    };
  if (
    category === "study-years" &&
    items.some((item) => !["1", "2", "3", "4"].includes(item.value))
  )
    return {
      success: false as const,
      error: "Study years must stay within the supported values 1 to 4.",
    };
  if (category === "profile-interests" && items.length > 9)
    return {
      success: false as const,
      error: "Profiles support up to 9 interest options.",
    };
  if (
    category === "event-modes" &&
    items.some(
      (item) =>
        !EVENT_MODES.includes(item.value as (typeof EVENT_MODES)[number]),
    )
  )
    return {
      success: false as const,
      error:
        "Event modes must use the supported values offline, online or hybrid.",
    };
  if (
    category === "event-modes" &&
    (items.length !== EVENT_MODES.length ||
      EVENT_MODES.some((mode) => !items.some((item) => item.value === mode)))
  )
    return {
      success: false as const,
      error:
        "Keep all three supported event modes: offline, online and hybrid.",
    };
  if (category === "event-modes" && items.every((item) => item.on === false))
    return {
      success: false as const,
      error: "Keep at least one event mode visible in the event editor.",
    };
  if (category === "event-types" && items.every((item) => item.on === false))
    return {
      success: false as const,
      error: "Keep at least one event type visible in the event editor.",
    };

  const firestore = getAdminFirestore();
  const reference = firestore.doc(gdgPaths.masterDataCategory(category));
  const existingSnapshot = await reference.get();
  const existing = Array.isArray(existingSnapshot.data()?.items)
    ? (existingSnapshot.data()?.items as MasterDataItem[])
    : masterDataCategories[category].defaults;
  const removedValues = existing
    .map((item) => item.value)
    .filter((value) => !items.some((item) => item.value === value));

  for (const value of removedValues) {
    let inUse = false;
    if (category === "event-types") {
      inUse = !(
        await firestore
          .collection("platforms/gdg/events")
          .where("type", "==", value)
          .limit(1)
          .get()
      ).empty;
    } else if (category === "event-modes") {
      inUse = !(
        await firestore
          .collection("platforms/gdg/events")
          .where("mode", "==", value)
          .limit(1)
          .get()
      ).empty;
    } else if (category === "team-groups") {
      inUse = !(
        await firestore
          .collection("platforms/gdg/teamMembers")
          .where("group", "==", value)
          .limit(1)
          .get()
      ).empty;
    } else if (category === "team-sessions") {
      inUse = !(
        await firestore
          .collection("platforms/gdg/teamMembers")
          .where("session", "==", value)
          .limit(1)
          .get()
      ).empty;
    } else if (category === "profile-interests") {
      inUse = !(
        await firestore
          .collection("platforms/gdg/users")
          .where("interests", "array-contains", value)
          .limit(1)
          .get()
      ).empty;
    } else if (category === "study-years") {
      inUse = !(
        await firestore
          .collection("platforms/gdg/users")
          .where("year", "==", Number(value))
          .limit(1)
          .get()
      ).empty;
    }
    if (inUse)
      return {
        success: false as const,
        error: `“${value}” is already used. Update those records before removing this option.`,
      };
  }

  await reference.set({
    items,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: actor.uid,
  });
  await firestore.collection("platforms/gdg/auditLog").add({
    action: "master_data_updated",
    actorUid: actor.uid,
    targetUid: category,
    before: existing,
    after: items,
    createdAt: FieldValue.serverTimestamp(),
  });
  revalidatePath("/admin/master-data");
  revalidatePath(`/admin/master-data/${category}`);
  revalidatePath("/team");
  revalidatePath("/admin/members/team");
  revalidatePath("/admin/events");
  revalidatePath("/admin/events/new");
  revalidatePath("/events");
  revalidatePath("/profile");
  return { success: true as const };
}
