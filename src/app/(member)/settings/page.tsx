import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/server";
import { getSettings } from "@/lib/settings";
import SettingsForm from "./_components/SettingsForm";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const settings = getSettings(user.profile.settings);
  const createdAt = (
    user.profile.createdAt as { toDate?: () => Date } | undefined
  )?.toDate?.();
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
      <h1 className="text-3xl font-semibold text-ink">Settings</h1>
      <p className="mt-2 text-mute">
        Manage your member preferences and account details.
      </p>
      <SettingsForm
        initial={settings}
        account={{
          name: user.name,
          email: user.email,
          role: user.role,
          created:
            createdAt?.toLocaleDateString("en-IN", { dateStyle: "medium" }) ??
            "Member",
        }}
      />
    </main>
  );
}
