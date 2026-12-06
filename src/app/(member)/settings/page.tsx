import type { Metadata } from "next";
export const metadata: Metadata = { title: "Settings" };
export default function SettingsPage() {
  return (
    <section className="rounded-2xl border border-border bg-white p-7">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="mt-2 text-mute">
        Manage your member preferences and account details.
      </p>
    </section>
  );
}
