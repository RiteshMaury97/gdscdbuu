"use client";

import { useMemo, useState } from "react";
import type { FirstRegistration } from "@/lib/sso/sources.server";

const platformLabel = (platform: string) =>
  platform === "gdg"
    ? "GDG on Campus DBUU"
    : platform === "awsSbgl"
      ? "AWS Student Builder Group"
      : "Unknown";

export default function FirstRegistrations({
  registrations,
}: {
  registrations: FirstRegistration[];
}) {
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return registrations.filter(
      (registration) =>
        !normalized ||
        registration.name.toLowerCase().includes(normalized) ||
        registration.email.toLowerCase().includes(normalized) ||
        registration.uid.toLowerCase().includes(normalized),
    );
  }, [query, registrations]);

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-card">
      <div className="flex flex-col gap-4 border-b border-line p-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">First registrations</h2>
          <p className="mt-1 text-sm text-mute">
            The original platform recorded for each central member identity.
          </p>
        </div>
        <label className="grid gap-1 text-sm sm:w-80">
          Search members
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, email or UID"
            className="rounded-xl border border-line bg-paper px-3 py-2.5 text-ink placeholder:text-mute"
          />
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-wash text-xs uppercase tracking-wide text-mute">
            <tr>
              <th className="px-5 py-3 font-semibold">Member</th>
              <th className="px-5 py-3 font-semibold">First platform</th>
              <th className="px-5 py-3 font-semibold">First registered</th>
              <th className="px-5 py-3 font-semibold">Platforms</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {visible.map((registration) => (
              <tr key={registration.uid} className="align-top">
                <td className="px-5 py-4">
                  <p className="font-medium">{registration.name}</p>
                  <p className="mt-0.5 text-mute">
                    {registration.email || registration.uid}
                  </p>
                </td>
                <td className="px-5 py-4">
                  <span className="inline-flex rounded-full bg-wash px-3 py-1 text-xs font-medium">
                    {platformLabel(registration.firstPlatform)}
                  </span>
                </td>
                <td className="px-5 py-4 text-mute">
                  {registration.firstRegisteredAt
                    ? new Date(registration.firstRegisteredAt).toLocaleDateString(
                        "en-IN",
                        { day: "numeric", month: "short", year: "numeric" },
                      )
                    : "Unknown"}
                </td>
                <td className="px-5 py-4 text-mute">
                  {registration.platforms.length
                    ? registration.platforms.map(platformLabel).join(", ")
                    : "No platform sign-in recorded"}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-12 text-center text-mute">
                  {registrations.length
                    ? "No members match this search."
                    : "No central member identities have been recorded yet."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line px-5 py-3 text-xs text-mute">
        Showing {visible.length} of {registrations.length} members. Older
        records without a source are labelled Unknown.
      </p>
    </section>
  );
}
