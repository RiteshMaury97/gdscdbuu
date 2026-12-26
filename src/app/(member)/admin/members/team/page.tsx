import { getAdminFirestore, requireRole } from "@/lib/auth/server";
import TeamManager, { type TeamRow } from "../_components/TeamManager";
export default async function ManageTeamPage() {
  const actor = await requireRole(["admin", "lead"]);
  if (!actor) return null;
  const [team, members] = await Promise.all([
    getAdminFirestore()
      .collection("platforms/gdg/teamMembers")
      .orderBy("order")
      .limit(100)
      .get(),
    getAdminFirestore()
      .collection("platforms/gdg/users")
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
      slug: String(v.slug ?? ""),
      color: (v.color ?? "blue") as TeamRow["color"],
      labelPosition: (v.labelPosition ??
        "top-left") as TeamRow["labelPosition"],
      photoFocus:
        v.photoFocus && typeof v.photoFocus === "object"
          ? (v.photoFocus as TeamRow["photoFocus"])
          : { x: 50, y: 50 },
      photoScale: Math.max(100, Math.min(170, Number(v.photoScale ?? 120))),
      photoOffsetY: Math.max(-80, Math.min(80, Number(v.photoOffsetY ?? 0))),
      skills: Array.isArray(v.skills)
        ? v.skills.filter((x): x is string => typeof x === "string")
        : [],
      memberSince: String(v.memberSince ?? ""),
      email: String(v.email ?? ""),
      showEmail: v.showEmail === true,
    };
  });
  const options = members.docs.map((d) => {
    const data = d.data();
    const photo = data.photo;
    return {
      uid: d.id,
      name: String(data.displayName ?? "Member"),
      email: String(data.email ?? ""),
      photoURL: String(data.photoURL ?? ""),
      profilePhotoURL:
        photo && typeof photo === "object" && "url" in photo &&
        typeof photo.url === "string"
          ? photo.url
          : "",
    };
  });
  return <TeamManager initialEntries={entries} members={options} />;
}
