import { getAdminFirestore, requireRole } from "@/lib/auth/server";
import TeamManager, { type TeamRow } from "../_components/TeamManager";
export default async function ManageTeamPage() {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) return null;
  const [team, members] = await Promise.all([
    getAdminFirestore()
      .collection("teamMembers")
      .orderBy("order")
      .limit(100)
      .get(),
    getAdminFirestore()
      .collection("users")
      .orderBy("displayName")
      .limit(250)
      .get(),
  ]);
  const entries: TeamRow[] = team.docs.map((d) => {
    const v = d.data();
    return {
      id: d.id,
      uid: String(v.uid ?? ""),
      name: String(v.name ?? ""),
      titleRole: String(v.titleRole ?? ""),
      group: String(v.group ?? "core"),
      bio: String(v.bio ?? ""),
      photo:
        v.photo && typeof v.photo === "object"
          ? (v.photo as TeamRow["photo"])
          : null,
      links:
        v.links && typeof v.links === "object"
          ? (v.links as Record<string, string>)
          : {},
      batch: String(v.batch ?? ""),
      order: Number(v.order ?? 0),
      visible: v.visible === true,
    };
  });
  const options = members.docs.map((d) => ({
    uid: d.id,
    name: String(d.data().displayName ?? "Member"),
    email: String(d.data().email ?? ""),
  }));
  return <TeamManager initialEntries={entries} members={options} />;
}
