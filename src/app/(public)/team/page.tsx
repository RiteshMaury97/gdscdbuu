import type { Metadata } from "next";
import PageHead from "@/components/PageHead";
import TeamDirectory from "./_components/TeamDirectory";
import { getPublicTeamMembers } from "@/lib/team.server";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const members = await getPublicTeamMembers();
  return (
    <>
      <PageHead
        title="Meet the team"
        sub="Students who run the chapter, led by our GDG on Campus Lead."
      />
      <TeamDirectory members={members} />
    </>
  );
}
