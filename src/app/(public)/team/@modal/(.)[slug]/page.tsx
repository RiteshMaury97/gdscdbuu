import { notFound } from "next/navigation";
import TeamModal from "../../_components/TeamModal";
import TeamMemberDetail from "../../_components/TeamMemberDetail";
import { getPublicTeamMember, getPublicTeamMembers } from "@/lib/team.server";
import { teamNeighborSlugs } from "@/lib/team";

export default async function TeamMemberModalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [member, members] = await Promise.all([
    getPublicTeamMember(slug),
    getPublicTeamMembers(),
  ]);
  if (!member) notFound();
  const neighbors = teamNeighborSlugs(members, slug);
  return (
    <TeamModal
      slug={slug}
      previousSlug={neighbors.previousSlug}
      nextSlug={neighbors.nextSlug}
    >
      <TeamMemberDetail member={member} {...neighbors} modal />
    </TeamModal>
  );
}
