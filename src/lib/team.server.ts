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

export const getPublicTeamMembers = cache(async (): Promise<TeamMember[]> => {
  try {
    const snapshot = await getAdminFirestore()
      .collection("platforms/gdg/teamMembers")
      .where("visible", "==", true)
      .limit(100)
      .get();
    if (snapshot.empty) return fallbackTeamMembers;
    const teamMembers = snapshot.docs.map((doc, index) =>
      toTeamMember(doc.id, doc.data(), index),
    );
    const firestore = getAdminFirestore();
    const linkedMembers = teamMembers.flatMap((member) =>
      !member.photo && member.uid
        ? [member as TeamMember & { uid: string }]
        : [],
    );
    const linkedProfiles = linkedMembers.length
      ? await firestore.getAll(
          ...linkedMembers.map((member) =>
            firestore.collection("users").doc(member.uid),
          ),
        )
      : [];
    const profilePhotoUrls = new Map(
      linkedMembers.map((member, index) => {
        const data = linkedProfiles[index]?.data();
        const storedPhoto = data?.photo;
        const storedPhotoUrl =
          storedPhoto && typeof storedPhoto === "object" &&
          "url" in storedPhoto && typeof storedPhoto.url === "string"
            ? storedPhoto.url
            : "";
        return [
          member.uid,
          storedPhotoUrl ||
            (typeof data?.photoURL === "string" ? data.photoURL : ""),
        ];
      }),
    );
    return teamMembers
      .map((member) => ({
        ...member,
        profilePhotoUrl: member.uid
          ? (profilePhotoUrls.get(member.uid) ?? "")
          : "",
      }))
      .sort(
        (a, b) =>
          groupOrder[a.group] - groupOrder[b.group] || a.order - b.order,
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
