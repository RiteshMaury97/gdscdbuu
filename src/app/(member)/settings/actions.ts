"use server";

import { FieldValue } from "firebase-admin/firestore";
import { requireUser, getAdminFirestore } from "@/lib/auth/server";
import { setMemberSubscription } from "@/lib/mail/subscriptions";

const keys = {
  notifications: [
    "newsletter",
    "eventAnnouncements",
    "eventReminders",
    "certificateIssued",
    "registrationUpdates",
  ],
  privacy: [
    "profileVisibleToMembers",
    "showOnTeamPage",
    "certificatesViewableByLink",
    "hidePhoneFromAdmins",
  ],
  preferences: [
    "startPage",
    "timeZone",
    "dateFormat",
    "sidebarCollapsed",
    "theme",
  ],
} as const;

export async function saveSettingsSection(
  section: keyof typeof keys,
  value: Record<string, unknown>,
) {
  const user = await requireUser();
  if (
    !(section in keys) ||
    !value ||
    Object.keys(value).some(
      (key) => !(keys[section] as readonly string[]).includes(key),
    )
  ) {
    throw new Error(
      "These settings are not valid. Reload the page and try again.",
    );
  }
  for (const [key, setting] of Object.entries(value)) {
    if (
      section === "preferences" &&
      key === "startPage" &&
      !["dashboard", "events", "profile"].includes(String(setting))
    )
      throw new Error("Choose a valid start page.");
    else if (
      section === "preferences" &&
      key === "theme" &&
      !["light", "dark", "system"].includes(String(setting))
    )
      throw new Error("Choose a valid theme.");
    else if (
      section === "preferences" &&
      key === "dateFormat" &&
      !["d MMM yyyy", "dd/MM/yyyy"].includes(String(setting))
    )
      throw new Error("Choose a valid date format.");
    else if (
      section === "preferences" &&
      key === "timeZone" &&
      (typeof setting !== "string" || setting.length > 80)
    )
      throw new Error("Enter a valid time zone.");
    else if (
      !(
        section === "preferences" &&
        (key === "startPage" ||
          key === "dateFormat" ||
          key === "timeZone" ||
          key === "theme")
      ) &&
      typeof setting !== "boolean"
    )
      throw new Error("A setting value was invalid.");
  }
  if (
    section === "privacy" &&
    value.showOnTeamPage === true &&
    !["core", "lead", "admin"].includes(user.role)
  ) {
    throw new Error("Only core team members can appear on the Team page.");
  }
  if (section === "notifications" && typeof value.newsletter === "boolean") {
    await setMemberSubscription(user.email, user.uid, value.newsletter);
  }
  await getAdminFirestore()
    .doc(`platforms/gdg/users/${user.uid}`)
    .set(
      {
        settings: { [section]: value },
        ...(section === "notifications" && typeof value.newsletter === "boolean"
          ? { newsletter: value.newsletter }
          : {}),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  return true;
}
