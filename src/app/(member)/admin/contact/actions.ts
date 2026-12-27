"use server";

import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminFirestore, requireRole } from "@/lib/auth/server";

export async function markContactMessageReadAction(id: string) {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) throw new Error("You do not have access to the contact inbox.");
  if (!id || id.length > 200 || id.includes("/"))
    throw new Error("Invalid contact message.");

  const message = getAdminFirestore().collection("contactMessages").doc(id);
  const snapshot = await message.get();
  if (!snapshot.exists)
    throw new Error("This contact message no longer exists.");

  await message.update({
    readAt: FieldValue.serverTimestamp(),
    readBy: actor.uid,
  });
  revalidatePath("/admin/contact");
}
