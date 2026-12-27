import {
  AtSign,
  BriefcaseBusiness,
  Camera,
  CodeXml,
  Globe,
} from "lucide-react";
import TeamCard from "@/components/TeamCard";
import type { TeamMember } from "@/lib/team";
import TeamMemberNavigation from "./TeamMemberNavigation";

const socialLinks = [
  { key: "github", label: "GitHub", Icon: CodeXml },
  { key: "linkedin", label: "LinkedIn", Icon: BriefcaseBusiness },
  { key: "x", label: "X", Icon: AtSign },
  { key: "instagram", label: "Instagram", Icon: Camera },
  { key: "website", label: "Portfolio", Icon: Globe },
] as const;

export default function TeamMemberDetail({
  member,
  groupLabel,
  sessionLabel,
  previousSlug,
  nextSlug,
  modal = false,
}: {
  member: TeamMember;
  groupLabel: string;
  sessionLabel: string;
  previousSlug?: string;
  nextSlug?: string;
  modal?: boolean;
}) {
  const Heading = modal ? "h2" : "h1";
  const links = socialLinks.filter(({ key }) => member.links[key]);

  return (
    <article className="grid items-center gap-8 p-6 sm:p-9 md:grid-cols-[280px_1fr]">
      <div className="mx-auto w-full max-w-[280px]">
        <TeamCard
          name={member.name}
          role={member.titleRole}
          color={member.color}
          labelPosition={member.labelPosition}
          photoUrl={member.photo?.url}
          photoFocus={member.photoFocus}
          lead={member.group === "lead"}
          showSrOnly={false}
        />
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-wash px-3 py-1 text-xs font-medium text-mute">
            {sessionLabel}
          </span>
          <span className="rounded-full bg-wash px-3 py-1 text-xs font-medium capitalize text-mute">
            {groupLabel}
          </span>
          {member.batch && (
            <span className="rounded-full bg-wash px-3 py-1 text-xs text-mute">
              {member.batch}
            </span>
          )}
        </div>
        <Heading
          id={modal ? "team-member-dialog-title" : undefined}
          className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
        >
          {member.name}
        </Heading>
        <p className="mt-2 text-lg text-gblue">{member.titleRole}</p>
        {member.headline && <p className="mt-2 font-medium text-ink">{member.headline}</p>}
        {member.bio && (
          <p className="mt-5 max-w-prose leading-relaxed text-mute">
            {member.bio}
          </p>
        )}
        {member.skills.length > 0 && (
          <ul
            aria-label="Skills and focus areas"
            className="mt-5 flex flex-wrap gap-2"
          >
            {member.skills.map((skill) => (
              <li
                key={skill}
                className="rounded-full border border-line px-3 py-1 text-sm text-ink"
              >
                {skill}
              </li>
            ))}
          </ul>
        )}
        {member.expertise.length > 0 && <section className="mt-6"><h2 className="font-semibold">Areas of expertise</h2><ul className="mt-2 flex flex-wrap gap-2">{member.expertise.map((item) => <li key={item} className="rounded-full bg-wash px-3 py-1 text-sm">{item}</li>)}</ul></section>}
        {member.projects.length > 0 && <section className="mt-6"><h2 className="font-semibold">Projects and contributions</h2><ul className="mt-2 list-inside list-disc space-y-1 text-mute">{member.projects.map((item) => <li key={item}>{item}</li>)}</ul></section>}
        {member.achievements.length > 0 && <section className="mt-6"><h2 className="font-semibold">Certifications and achievements</h2><ul className="mt-2 list-inside list-disc space-y-1 text-mute">{member.achievements.map((item) => <li key={item}>{item}</li>)}</ul></section>}
        {member.education && <p className="mt-5 text-sm text-mute">{member.education}</p>}
        {(member.memberSince || member.batch) && (
          <p className="mt-5 text-sm text-mute">
            {member.memberSince
              ? `Member since ${member.memberSince}`
              : member.batch}
          </p>
        )}
        {links.length > 0 && (
          <ul
            aria-label={`${member.name}'s links`}
            className="mt-6 flex flex-wrap gap-2"
          >
            {links.map(({ key, label, Icon }) => (
              <li key={key}>
                <a
                  href={member.links[key]}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="inline-flex size-11 items-center justify-center rounded-full border border-line text-ink hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
                >
                  <Icon aria-hidden="true" className="size-5" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <TeamMemberNavigation
          previousSlug={previousSlug}
          nextSlug={nextSlug}
          keyboard={!modal}
        />
      </div>
    </article>
  );
}
