import "server-only";
import { cache } from "react";
import { getAdminFirestore } from "@/lib/auth/server";
import { MissingEnvError } from "@/lib/env";
import { gdgPaths } from "@/lib/firestore-paths";
import { isSuspendedAccount } from "@/lib/invitation-policy";
import { fallbackTeamMembers, toTeamMember, type TeamMember } from "@/lib/team";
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
    const firestore = getAdminFirestore();
    const documents = await Promise.all(
      snapshot.docs.map(async (document, index) => {
        const raw = document.data();
        const uid = typeof raw.uid === "string" ? raw.uid : "";
        if (uid) {
          const [profile, access] = await Promise.all([
            firestore.doc(gdgPaths.user(uid)).get(),
            firestore.doc(gdgPaths.access(uid)).get(),
          ]);
          if (isSuspendedAccount(profile.data()?.status, access.data()?.organizations?.gdg?.status)) return null;
        }
        return toTeamMember(document.id, raw, index);
      }),
    );
    return documents
      .filter((member): member is TeamMember => member !== null)
      .sort(
        (a, b) =>
          sessionYear(b.session) - sessionYear(a.session) ||
          b.session.localeCompare(a.session) ||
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
