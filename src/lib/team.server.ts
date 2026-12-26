import "server-only";
import { cache } from "react";
import { getAdminFirestore } from "@/lib/auth/server";
import { MissingEnvError } from "@/lib/env";
import {
  fallbackTeamMembers,
  toTeamMember,
  type TeamGroup,
  type TeamMember,
} from "@/lib/team";

const groupOrder: Record<TeamGroup, number> = {
  lead: 0,
  faculty: 1,
  core: 2,
  volunteer: 3,
  alumni: 3,
};
const sessionYear = (session: string) =>
  Number(session.match(/(?:19|20)\d{2}/)?.[0] ?? 0);

export const getPublicTeamMembers = cache(async (): Promise<TeamMember[]> => {
  try {
    const snapshot = await getAdminFirestore()
      .collection("platforms/gdg/teamMembers")
      .where("visible", "==", true)
      .limit(100)
      .get();
    if (snapshot.empty) return fallbackTeamMembers;
    return snapshot.docs
      .map((doc, index) => toTeamMember(doc.id, doc.data(), index))
      .sort(
        (a, b) =>
          sessionYear(b.session) - sessionYear(a.session) ||
          b.session.localeCompare(a.session) ||
          groupOrder[a.group] - groupOrder[b.group] ||
          a.order - b.order,
      );
  } catch (error) {
    console.error(
      error instanceof MissingEnvError
        ? `Missing required environment variable: ${error.envName}`
        : "Public team could not load; using sample team data.",
    );
    return fallbackTeamMembers;
  }
});

export async function getPublicTeamMember(slug: string) {
  const members = await getPublicTeamMembers();
  return members.find((member) => member.slug === slug) ?? null;
}
