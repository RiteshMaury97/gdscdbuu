import { notFound } from "next/navigation";
import TeamModal from "../../_components/TeamModal";
import TeamMemberDetail from "../../_components/TeamMemberDetail";
import { getPublicTeamMember, getPublicTeamMembers } from "@/lib/team.server";
import { teamNeighborSlugs } from "@/lib/team";
import { getMasterData } from "@/lib/master-data.server";

export default async function TeamMemberModalPage({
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
  const neighbors = teamNeighborSlugs(sessionMembers, slug);
  return (
    <TeamModal
      slug={slug}
      previousSlug={neighbors.previousSlug}
      nextSlug={neighbors.nextSlug}
    >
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
        {...neighbors}
        modal
      />
    </TeamModal>
  );
}
