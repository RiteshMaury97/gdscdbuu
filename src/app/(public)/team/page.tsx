import type { Metadata } from "next";
import PageHead from "@/components/PageHead";
import TeamCard from "@/components/TeamCard";
import { getPublicTeamMembers } from "@/lib/team.server";
import type { TeamGroup } from "@/lib/team";

export const metadata: Metadata = { title: "Team" };
const groups: { id: string; members: TeamGroup[]; label: string }[] = [
  { id: "president", members: ["lead"], label: "President" },
  { id: "faculty", members: ["faculty"], label: "Faculty" },
  { id: "core", members: ["core"], label: "Core team" },
  { id: "volunteers", members: ["volunteer", "alumni"], label: "Volunteers" },
];

export default async function TeamPage() {
  const members = await getPublicTeamMembers();
  return (
    <>
      <PageHead
        title="Meet the team"
        sub="Students who run the chapter, led by our GDG on Campus Lead."
      />
      <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-7">
        {groups.map(({ id, members: groupIds, label }) => {
          const group = members.filter((member) =>
            groupIds.includes(member.group),
          );
          if (!group.length) return null;
          return (
            <section key={id} aria-labelledby={`team-${id}`} className="mb-14">
              <h2
                id={`team-${id}`}
                className="mb-8 text-center text-xl font-semibold text-ink"
              >
                {label}
              </h2>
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
        {!members.length && (
          <p className="text-center text-mute">The team will be here soon.</p>
        )}
      </div>
    </>
  );
}
