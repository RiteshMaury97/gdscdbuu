import type { Metadata } from "next";
import Link from "next/link";
import PopOutProfilePhoto from "@/components/PopOutProfilePhoto";
import { getPublicTeamMembers } from "@/lib/team.server";
import type { TeamGroup } from "@/lib/team";
import styles from "./team-page.module.css";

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
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.accent} aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
          <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            Meet the team
          </h1>
          <p className={styles.subtitle}>
            Students who run the chapter, led by our GDG on Campus Lead.
          </p>
        </header>
        <div className={styles.groups}>
          {groups.map(({ id, members: groupIds, label }) => {
            const group = members.filter((member) =>
              groupIds.includes(member.group),
            );
            if (!group.length) return null;
            return (
              <section
                key={id}
                aria-labelledby={`team-${id}`}
                className={styles.panel}
              >
                <h2
                  id={`team-${id}`}
                  className="mb-8 text-center text-xl font-semibold text-ink sm:text-2xl"
                >
                  {label}
                </h2>
                <ul className={styles.cards}>
                  {group.map((member) => {
                    const photoSrc = member.photo?.url;

                    return (
                      <li key={member.id} className={styles.card}>
                        <Link
                          href={`/team/${member.slug}`}
                          aria-label={`View ${member.name}'s profile, ${member.titleRole}`}
                          className="group block rounded-2xl p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
                        >
                          <PopOutProfilePhoto
                            imageSrc={photoSrc ?? undefined}
                            name={member.name}
                            size={300}
                            photoScale={member.photoScale}
                            photoOffsetY={member.photoOffsetY}
                          />
                          <span className="sr-only">
                            {member.name}, {member.titleRole}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
        {!members.length && (
          <p className="text-center text-mute">The team will be here soon.</p>
        )}
      </div>
    </div>
  );
}
