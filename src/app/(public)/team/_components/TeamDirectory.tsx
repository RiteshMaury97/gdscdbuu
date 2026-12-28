"use client";

import { useState } from "react";
import TeamCard from "@/components/TeamCard";
import type { MasterDataItem } from "@/lib/master-data";
import type { TeamMember } from "@/lib/team";

function sessionYear(session: string) {
  return Number(session.match(/(?:19|20)\d{2}/)?.[0] ?? 0);
}

export default function TeamDirectory({
  members,
  groups,
  sessions: masterSessions,
}: {
  members: TeamMember[];
  groups: MasterDataItem[];
  sessions: MasterDataItem[];
}) {
  const visibleGroups = groups.filter((group) => group.on !== false);
  const visibleGroupValues = new Set(visibleGroups.map((group) => group.value));
  const displayGroups = [
    ...visibleGroups,
    { value: "__other_team_members__", label: "Other team members" },
  ];
  const knownSessions = new Set(masterSessions.map((session) => session.value));
  const sessions = [
    ...masterSessions,
    ...[...new Set(members.map((member) => member.session))]
      .filter((session) => !knownSessions.has(session))
      .map((session) => ({
        value: session,
        label: `${session} · not in master data`,
      })),
  ].sort(
    (a, b) =>
      sessionYear(b.value) - sessionYear(a.value) ||
      b.value.localeCompare(a.value),
  );
  const [selectedSession, setSelectedSession] = useState(
    () => sessions[0]?.value ?? "",
  );
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(12);
  const sessionMembers = members.filter(
    (member) => member.session === selectedSession,
  );
  const matchingMembers = sessionMembers.filter((member) =>
    `${member.name} ${member.titleRole} ${member.group} ${member.skills.join(" ")} ${member.expertise.join(" ")}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const pageMembers = matchingMembers.slice(0, visibleCount);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-7">
      {sessions.length > 1 && (
        <label className="mx-auto mb-10 block max-w-xs text-sm font-medium text-ink">
          View team session / year
          <select
            value={selectedSession}
            onChange={(event) => setSelectedSession(event.target.value)}
            className="mt-2 block w-full rounded-xl border border-line bg-card px-4 py-3"
          >
            {sessions.map((session) => (
              <option key={session.value} value={session.value}>
                {session.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="mx-auto mb-8 block max-w-xl text-sm font-medium">
        Search by name, role, department, or skill
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setVisibleCount(12);
          }}
          className="mt-2 block w-full rounded-xl border border-line bg-card px-4 py-3"
          placeholder="Try design, React, or a member name"
        />
      </label>
      {selectedSession && (
        <h2 className="mb-10 text-center text-2xl font-semibold text-ink">
          Team ·{" "}
          {sessions.find((session) => session.value === selectedSession)
            ?.label ?? selectedSession}
        </h2>
      )}
      {displayGroups.map(({ value, label }) => {
        const group = pageMembers.filter((member) =>
          value === "__other_team_members__"
            ? !visibleGroupValues.has(member.group)
            : member.group === value,
        );
        if (!group.length) return null;
        return (
          <section
            key={value}
            aria-labelledby={`team-${value}`}
            className="mb-14"
          >
            <h3
              id={`team-${value}`}
              className="mb-8 text-center text-xl font-semibold text-ink"
            >
              {label}
            </h3>
            <ul className="grid grid-cols-2 items-start justify-items-center gap-x-3 gap-y-10 sm:gap-x-6 sm:gap-y-14 lg:grid-cols-3 lg:gap-x-5">
              {group.map((member, index) => (
                <li
                  key={member.id}
                  className="w-full max-w-[336px] text-center"
                >
                  <TeamCard
                    name={member.name}
                    role={member.titleRole}
                    color={member.color}
                    labelPosition={member.labelPosition}
                    labelIndex={index}
                    photoUrl={member.photo?.url}
                    photoFocus={member.photoFocus}
                    href={`/team/${member.slug}`}
                    lead={member.group === "lead"}
                    priority={index < 3}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!sessionMembers.length && (
        <p className="text-center text-mute">
          The team for this session will be here soon.
        </p>
      )}
      {sessionMembers.length > 0 && !matchingMembers.length && (
        <p role="status" className="text-center text-mute">
          No team members match that search.
        </p>
      )}
      {matchingMembers.length > visibleCount && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => setVisibleCount((count) => count + 12)}
            className="rounded-full border border-line px-5 py-2.5 font-medium hover:bg-wash"
          >
            Show more team members
          </button>
        </div>
      )}
    </div>
  );
}
