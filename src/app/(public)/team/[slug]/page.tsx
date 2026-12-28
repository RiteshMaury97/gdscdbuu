import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TeamMemberDetail from "../_components/TeamMemberDetail";
import { getPublicTeamMember, getPublicTeamMembers } from "@/lib/team.server";
import { teamNeighborSlugs } from "@/lib/team";
import { getMasterData } from "@/lib/master-data.server";

export const dynamicParams = true;
export const revalidate = 60;
export async function generateStaticParams() {
  return (await getPublicTeamMembers()).map(({ slug }) => ({ slug }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const member = await getPublicTeamMember(slug);
  if (!member) return { title: "Team member not found" };
  const description =
    `${member.titleRole} at GDG on Campus DBUU. ${member.bio}`.trim();
  const images = member.photo?.url ? [member.photo.url] : [];
  return {
    title: member.name,
    description,
    openGraph: {
      title: `${member.name} · ${member.titleRole}`,
      description,
      images,
    },
  };
}
export default async function TeamMemberPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [member, members, groups, sessions] = await Promise.all([
    getPublicTeamMember(slug),
    getPublicTeamMembers(),
    getMasterData("team-groups"),
    getMasterData("team-sessions"),
  ]);
  if (!member) notFound();
  const sessionMembers = members.filter(
    (candidate) => candidate.session === member.session,
  );
  return (
    <main className="mx-auto my-10 max-w-5xl rounded-3xl border border-line bg-card shadow-sm">
      <TeamMemberDetail
        member={member}
        groupLabel={
          groups.find((group) => group.value === member.group)?.on === false
            ? "Other team members"
            : (groups.find((group) => group.value === member.group)?.label ??
              member.group)
        }
        sessionLabel={
          sessions.find((session) => session.value === member.session)?.label ??
          member.session
        }
        {...teamNeighborSlugs(sessionMembers, slug)}
      />
    </main>
  );
}
