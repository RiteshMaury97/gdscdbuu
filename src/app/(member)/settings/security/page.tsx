import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/server";
import SecuritySettings from "../_components/SecuritySettings";

export const metadata: Metadata = { title: "Security settings" };

export default async function SecuritySettingsPage() {
  const user = await requireUser();
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
      <h1 className="text-3xl font-semibold text-ink">Security</h1>
      <p className="mt-2 max-w-2xl text-mute">
        Set up an authenticator and verify your identity again before sensitive
        administrator actions.
      </p>
      <SecuritySettings role={user.role} />
    </main>
  );
}
