import type { Metadata } from "next";
import PageHead from "@/components/PageHead";
import TeamLanyardRail from "@/components/TeamLanyardRail";
import { team } from "@/lib/data";

export const metadata: Metadata = { title: "Team" };

const tones = [1, 2, 3, 4, 5] as const;

export default function Team() {
  const members = team.map((member, index) => ({
    id: `${member.name}-${index}`,
    name: member.name,
    role: member.role,
    team: "GDG on Campus · DBUU",
    image: "",
    tone: tones[index % tones.length],
    bio: "Building a welcoming community at DBUU through learning, collaboration, and hands-on events.",
    tags: ["Community", "Technology"],
  }));

  return (
    <>
      <PageHead
        title="Meet the team"
        sub="Students who run the chapter, led by our GDG on Campus Lead."
      />
      <TeamLanyardRail
        items={members}
        heading="Our team"
        caption="Meet the students building the GDG on Campus community at DBUU."
        className="mx-auto max-w-6xl"
      />
    </>
  );
}
