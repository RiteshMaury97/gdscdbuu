"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export type ProfessionalMember = {
  name: string;
  role: string;
  publicUrl: string;
  headline: string;
  completion: number;
  linkedinAdded: boolean;
  missing: string[];
};

const MISSING_OPTIONS = [
  { value: "headline", label: "Headline" },
  { value: "bio", label: "Bio" },
  { value: "skills", label: "Skills" },
  { value: "LinkedIn link", label: "LinkedIn link" },
];

export default function ProfessionalDirectory({
  members,
}: {
  members: ProfessionalMember[];
}) {
  const [search, setSearch] = useState("");
  const [missingFilter, setMissingFilter] = useState("");
  const [message, setMessage] = useState("");
  const visible = useMemo(
    () =>
      members.filter((member) => {
        const matchesSearch = `${member.name} ${member.role} ${member.headline}`
          .toLowerCase()
          .includes(search.trim().toLowerCase());
        return matchesSearch && (!missingFilter || member.missing.includes(missingFilter));
      }),
    [members, missingFilter, search],
  );

  async function copyReminder(member: ProfessionalMember) {
    const reminder = member.missing.length
      ? `Hi ${member.name}, please update your professional profile with: ${member.missing.join(", ")}.`
      : `Hi ${member.name}, your professional profile looks complete. Thanks for keeping it up to date.`;
    try {
      await navigator.clipboard.writeText(reminder);
      setMessage(`Reminder copied for ${member.name}.`);
    } catch {
      setMessage(`Copy this reminder: ${reminder}`);
    }
  }

  return (
    <section className="mt-8 space-y-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_16rem]">
        <label className="text-sm font-medium text-ink">
          Search profiles
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="mt-2 h-11 w-full rounded-full border border-line bg-card px-4 text-ink placeholder:text-mute"
            placeholder="Name, role or headline"
          />
        </label>
        <label className="text-sm font-medium text-ink">
          Missing section
          <select
            value={missingFilter}
            onChange={(event) => setMissingFilter(event.target.value)}
            className="mt-2 h-11 w-full rounded-full border border-line bg-card px-4 text-ink"
          >
            <option value="">All profiles</option>
            {MISSING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                Missing {option.label.toLowerCase()}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-sm text-mute" aria-live="polite">
        Showing {visible.length} of {members.length} profiles
      </p>

      {visible.length ? (
        <ul className="grid gap-4 lg:grid-cols-2">
          {visible.map((member, index) => (
            <li
              key={`${member.name}-${index}`}
              className="rounded-2xl border border-line bg-card p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-semibold text-ink">
                    {member.name}
                  </h2>
                  <p className="mt-1 text-sm text-mute">{member.role}</p>
                </div>
                <span className="shrink-0 rounded-full bg-gblue/10 px-3 py-1.5 text-xs font-semibold text-gblue">
                  {member.completion}%
                </span>
              </div>

              <div className="mt-4">
                <div
                  className="h-2 overflow-hidden rounded-full bg-wash"
                  role="progressbar"
                  aria-label={`${member.name} profile completion`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={member.completion}
                >
                  <div
                    className="h-full rounded-full bg-gblue"
                    style={{ width: `${member.completion}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-mute">
                  {member.linkedinAdded ? "LinkedIn link added" : "LinkedIn link missing"}
                </p>
              </div>

              {member.missing.length ? (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-mute">
                    Missing sections
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {member.missing.map((item) => (
                      <span
                        key={item}
                        className="rounded-full bg-gyellow/20 px-3 py-1.5 text-xs font-medium text-ink"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="mt-4 rounded-xl bg-ggreen/10 px-3 py-2 text-sm font-medium text-ggreen">
                  Profile sections complete
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-2">
                {member.publicUrl && (
                  <Link
                    href={member.publicUrl}
                    className="inline-flex min-h-10 items-center rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-wash"
                  >
                    Preview public profile
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void copyReminder(member)}
                  className="min-h-10 rounded-full bg-gblue px-4 py-2 text-sm font-semibold text-on-blue hover:opacity-90"
                >
                  Copy reminder
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-7 text-center text-sm text-mute">
          No profiles match your search and missing-section filter.
        </p>
      )}

      {message && (
        <p role="status" className="rounded-xl border border-line bg-card p-4 text-sm text-ink">
          {message}
        </p>
      )}
      <p className="text-sm text-mute">
        Members manage personal profile fields. Official team roles and departments are managed in{" "}
        <Link className="font-medium text-gblue underline" href="/admin/members/team">
          Team management
        </Link>
        .
      </p>
    </section>
  );
}
