import type { StoredImage } from "@/lib/imagekit/types";
import { team as sampleTeam } from "@/lib/data";
import { masterDataCategories } from "@/lib/master-data";

export const teamColors = [
  "blue",
  "red",
  "yellow",
  "green",
  "pink",
  "deep",
] as const;

export const teamLabelPositions = [
  "top-left",
  "top-right",
  "left",
  "right",
  "bottom-left",
  "bottom-right",
] as const;

export type TeamColor = string;
export type TeamLabelPosition = (typeof teamLabelPositions)[number];
export type TeamGroup = string;

const teamColorHex: Record<(typeof teamColors)[number], string> = {
  blue: "#1a73e8",
  red: "#d93025",
  yellow: "#fbbc04",
  green: "#188038",
  pink: "#f3d2f4",
  deep: "#185b55",
};

export function toTeamColorHex(color: string) {
  if (/^#[\da-f]{6}$/i.test(color)) return color;
  return teamColorHex[color as keyof typeof teamColorHex] ?? teamColorHex.blue;
}
export type TeamMember = {
  id: string;
  uid?: string;
  slug: string;
  name: string;
  titleRole: string;
  group: TeamGroup;
  color: TeamColor;
  labelPosition: TeamLabelPosition;
  bio: string;
  photo: StoredImage | null;
  profilePhotoUrl: string;
  photoFocus: { x: number; y: number };
  photoScale: number;
  photoOffsetY: number;
  skills: string[];
  links: Record<string, string>;
  batch: string;
  session: string;
  memberSince: string;
  email: string;
  showEmail: boolean;
  order: number;
  visible: boolean;
};

export function slugifyTeamName(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

function sampleMembers(): TeamMember[] {
  const used = new Map<string, number>();
  return sampleTeam.map((member, index) => {
    const base = slugifyTeamName(member.name) || `member-${index + 1}`;
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    const slug = count === 1 ? base : `${base}-${count}`;
    return {
      id: `sample-${slug}`,
      slug,
      name: member.name,
      titleRole: member.role,
      group: index === 0 ? "lead" : "core",
      color: teamColors[index % teamColors.length],
      labelPosition: teamLabelPositions[index % teamLabelPositions.length],
      bio: "Building a welcoming community at DBUU through learning, collaboration and hands-on events.",
      photo: null,
      profilePhotoUrl: "",
      photoFocus: { x: 50, y: 50 },
      photoScale: 120,
      photoOffsetY: 0,
      skills: ["Community", "Technology"],
      links: {},
      batch: "",
      session: masterDataCategories["team-sessions"].defaults[0].value,
      memberSince: "",
      email: "",
      showEmail: false,
      order: index,
      visible: true,
    };
  });
}

export const fallbackTeamMembers = sampleMembers();

export function teamNeighborSlugs(members: TeamMember[], slug: string) {
  const index = members.findIndex((member) => member.slug === slug);
  if (index < 0 || members.length < 2)
    return { previousSlug: undefined, nextSlug: undefined };
  return {
    previousSlug: members[(index - 1 + members.length) % members.length].slug,
    nextSlug: members[(index + 1) % members.length].slug,
  };
}

export function toTeamMember(
  id: string,
  raw: Record<string, unknown>,
  index: number,
): TeamMember {
  const name = String(raw.name ?? "Team member").trim() || "Team member";
  const groupValue = String(raw.group ?? "core").toLowerCase();
  const group: TeamGroup =
    groupValue || masterDataCategories["team-groups"].defaults[2]?.value || "";
  const colorValue = String(raw.color ?? "");
  const color =
    teamColors.includes(colorValue as (typeof teamColors)[number]) ||
    /^#[\da-f]{6}$/i.test(colorValue)
      ? colorValue
      : teamColors[index % teamColors.length];
  const positionValue = String(raw.labelPosition ?? "");
  const labelPosition = teamLabelPositions.includes(
    positionValue as TeamLabelPosition,
  )
    ? (positionValue as TeamLabelPosition)
    : teamLabelPositions[index % teamLabelPositions.length];
  const photoValue = asRecord(raw.photo);
  const photo =
    typeof photoValue.url === "string" && photoValue.url
      ? ({
          ...photoValue,
          backgroundRemoved: photoValue.backgroundRemoved === true,
        } as unknown as StoredImage)
      : null;
  const focus = asRecord(raw.photoFocus);
  const safeLinks = Object.fromEntries(
    Object.entries(asRecord(raw.links)).filter(
      ([key, value]) =>
        ["github", "linkedin", "x", "instagram", "website"].includes(key) &&
        typeof value === "string" &&
        /^https:\/\//i.test(value),
    ),
  ) as Record<string, string>;
  const slug =
    typeof raw.slug === "string" && raw.slug.trim()
      ? slugifyTeamName(raw.slug)
      : `${slugifyTeamName(name) || "team-member"}-${id.slice(0, 6)}`;

  return {
    id,
    uid: typeof raw.uid === "string" ? raw.uid : undefined,
    slug: slug || `${slugifyTeamName(name) || "team-member"}-${index + 1}`,
    name,
    titleRole: String(raw.titleRole ?? "Team member"),
    group,
    color,
    labelPosition,
    bio: String(raw.bio ?? "").slice(0, 400),
    photo,
    profilePhotoUrl: "",
    photoFocus: {
      x: Math.max(0, Math.min(100, Number(focus.x ?? 50))),
      y: Math.max(0, Math.min(100, Number(focus.y ?? 50))),
    },
    photoScale: Math.max(100, Math.min(170, Number(raw.photoScale ?? 120))),
    photoOffsetY: Math.max(
      -80,
      Math.min(80, Number(raw.photoOffsetY ?? 0)),
    ),
    skills: Array.isArray(raw.skills)
      ? raw.skills
          .filter((skill): skill is string => typeof skill === "string")
          .slice(0, 12)
      : [],
    links: safeLinks,
    batch: String(raw.batch ?? ""),
    session:
      String(raw.session ?? "Session not set").trim() || "Session not set",
    memberSince: String(raw.memberSince ?? ""),
    email: String(raw.email ?? ""),
    showEmail: raw.showEmail === true,
    order: Number(raw.order ?? index),
    visible: raw.visible === true,
  };
}
