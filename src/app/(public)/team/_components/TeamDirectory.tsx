"use client";

import { useState } from "react";
import TeamCard from "@/components/TeamCard";
import type { TeamGroup, TeamMember } from "@/lib/team";

const groups: { id: string; members: TeamGroup[]; label: string }[] = [
  { id: "president", members: ["lead"], label: "President" },
  { id: "faculty", members: ["faculty"], label: "Faculty" },
  { id: "core", members: ["core"], label: "Core team" },
  { id: "volunteers", members: ["volunteer", "alumni"], label: "Volunteers" },
];

function sessionYear(session: string) {
  return Number(session.match(/(?:19|20)\d{2}/)?.[0] ?? 0);
}

export default function TeamDirectory({ members }: { members: TeamMember[] }) {
  const sessions = [...new Set(members.map((member) => member.session))].sort(
    (a, b) => sessionYear(b) - sessionYear(a) || b.localeCompare(a),
  );
  const [selectedSession, setSelectedSession] = useState(sessions[0] ?? "");
  const sessionMembers = members.filter(
    (member) => member.session === selectedSession,
  );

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
              <option key={session} value={session}>
                {session}
              </option>
            ))}
          </select>
        </label>
      )}
      {selectedSession && (
        <h2 className="mb-10 text-center text-2xl font-semibold text-ink">
          Team · {selectedSession}
        </h2>
      )}
      {groups.map(({ id, members: groupIds, label }) => {
        const group = sessionMembers.filter((member) =>
          groupIds.includes(member.group),
        );
        if (!group.length) return null;
        return (
          <section key={id} aria-labelledby={`team-${id}`} className="mb-14">
            <h3
              id={`team-${id}`}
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
    </div>
  );
}
