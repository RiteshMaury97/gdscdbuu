import type { Metadata } from "next";
import PageHead from "@/components/PageHead";
import TeamLanyardRail from "@/components/TeamLanyardRail";
import { team } from "@/lib/data";
import { getAdminFirestore } from "@/lib/auth/server";
import { MissingEnvError } from "@/lib/env";

export const metadata: Metadata = { title: "Team" };
export const dynamic = "force-dynamic";

const tones = [1, 2, 3, 4, 5] as const;

export default async function Team() {
  let saved: {
    id: string;
    name: string;
    titleRole: string;
    group: string;
    bio: string;
    photo: string;
    links: { label: string; href: string }[];
    order: number;
  }[] = [];
  try {
    const snapshot = await getAdminFirestore()
      .collection("teamMembers")
      .where("visible", "==", true)
      .orderBy("order")
      .limit(100)
      .get();
    saved = snapshot.docs.map((doc) => {
      const d = doc.data();
      const links = Object.entries((d.links ?? {}) as Record<string, string>)
        .filter(
          ([, href]) => typeof href === "string" && href.startsWith("http"),
        )
        .map(([label, href]) => ({ label, href }));
      return {
        id: doc.id,
        name: String(d.name ?? ""),
        titleRole: String(d.titleRole ?? ""),
        group: String(d.group ?? "core"),
        bio: String(d.bio ?? ""),
        photo: String((d.photo as { url?: string } | undefined)?.url ?? ""),
        links,
        order: Number(d.order ?? 0),
      };
    });
    const groupOrder: Record<string, number> = { lead: 0, core: 1, alumni: 2 };
    saved.sort(
      (a, b) =>
        (groupOrder[a.group] ?? 1) - (groupOrder[b.group] ?? 1) ||
        a.order - b.order,
    );
  } catch (error) {
    console.error(
      error instanceof MissingEnvError
        ? `Missing required environment variable: ${error.envName}`
        : "Public team could not load; using sample team data.",
    );
    saved = [];
  }
  const members = saved.length
    ? saved.map((member, index) => ({
        id: member.id,
        name: member.name,
        role: member.titleRole,
        team: `GDG on Campus · DBUU · ${member.group}`,
        image: member.photo,
        bio: member.bio,
        tags: [member.group, "Community"],
        links: member.links,
        tone: tones[index % tones.length],
      }))
    : team.map((member, index) => ({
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
