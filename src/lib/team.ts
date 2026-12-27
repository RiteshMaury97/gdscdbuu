import { team as sampleTeam } from "@/lib/data";
import { masterDataCategories } from "@/lib/master-data";
import { applyProfessionalVisibility } from "@/lib/profile-visibility";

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
  slug: string;
  name: string;
  titleRole: string;
  group: TeamGroup;
  color: TeamColor;
  labelPosition: TeamLabelPosition;
  bio: string;
  headline: string;
  photo: { url: string; width: number; height: number; name: string } | null;
  photoFocus: { x: number; y: number };
  skills: string[];
  expertise: string[];
  projects: string[];
  achievements: string[];
  education: string;
  links: Record<string, string>;
  professionalVisibility: {
    bio: boolean;
    skills: boolean;
    links: boolean;
    projects: boolean;
    achievements: boolean;
    education: boolean;
  };
  batch: string;
  session: string;
  memberSince: string;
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
      headline: "",
      photo: null,
      photoFocus: { x: 50, y: 50 },
      skills: ["Community", "Technology"],
      expertise: [],
      projects: [],
      achievements: [],
      education: "",
      professionalVisibility: { bio: true, skills: true, links: true, projects: false, achievements: false, education: false },
      links: {},
      batch: "",
      session: masterDataCategories["team-sessions"].defaults[0].value,
      memberSince: "",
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
    typeof photoValue.url === "string" && /^https:\/\/ik\.imagekit\.io\//.test(photoValue.url)
      ? {
          url: photoValue.url,
          width: typeof photoValue.width === "number" ? photoValue.width : 0,
          height: typeof photoValue.height === "number" ? photoValue.height : 0,
          name: typeof photoValue.name === "string" ? photoValue.name.slice(0, 120) : "Team member photo",
        }
      : null;
  const focus = asRecord(raw.photoFocus);
  const visibilityRaw = asRecord(raw.professionalVisibility);
  const professionalVisibility = {
    bio: visibilityRaw.bio !== false,
    skills: visibilityRaw.skills !== false,
    links: visibilityRaw.links !== false,
    projects: visibilityRaw.projects === true,
    achievements: visibilityRaw.achievements === true,
    education: visibilityRaw.education === true,
  };
  const safeLinks = Object.fromEntries(
    Object.entries(asRecord(raw.links)).flatMap(([key, value]) => {
      if (typeof value !== "string") return [];
      try {
        const url = new URL(value);
        if (url.protocol !== "https:" || url.username || url.password) return [];
        if (key === "linkedin" && (url.hostname !== "linkedin.com" && url.hostname !== "www.linkedin.com" || !/^\/in\/[a-z0-9-_%]+\/?$/i.test(url.pathname))) return [];
        if (key === "github" && (url.hostname !== "github.com" && url.hostname !== "www.github.com" || !/^\/[a-z0-9-]+\/?$/i.test(url.pathname))) return [];
        if (key === "x" && !["x.com", "www.x.com", "twitter.com", "www.twitter.com"].includes(url.hostname)) return [];
        if (key === "instagram" && !["instagram.com", "www.instagram.com"].includes(url.hostname)) return [];
        if (key !== "github" && key !== "linkedin" && key !== "x" && key !== "instagram" && key !== "website") return [];
        return [[key, url.toString()]];
      } catch {
        return [];
      }
    }),
  ) as Record<string, string>;
  const slug =
    typeof raw.slug === "string" && raw.slug.trim()
      ? slugifyTeamName(raw.slug)
      : `${slugifyTeamName(name) || "team-member"}-${id.slice(0, 6)}`;
  const profileSections = applyProfessionalVisibility(
    {
      bio: String(raw.bio ?? "").slice(0, 400),
      headline: String(raw.headline ?? "").slice(0, 120),
      skills: Array.isArray(raw.skills) ? raw.skills.filter((skill): skill is string => typeof skill === "string").slice(0, 12) : [],
      expertise: Array.isArray(raw.expertise) ? raw.expertise.filter((item): item is string => typeof item === "string").slice(0, 8) : [],
      projects: Array.isArray(raw.projects) ? raw.projects.filter((item): item is string => typeof item === "string").slice(0, 5) : [],
      achievements: Array.isArray(raw.achievements) ? raw.achievements.filter((item): item is string => typeof item === "string").slice(0, 5) : [],
      education: String(raw.education ?? "").slice(0, 160),
    },
    professionalVisibility,
  );

  return {
    id: slug || `${slugifyTeamName(name) || "team-member"}-${index + 1}`,
    slug: slug || `${slugifyTeamName(name) || "team-member"}-${index + 1}`,
    name,
    titleRole: String(raw.titleRole ?? "Team member"),
    group,
    color,
    labelPosition,
    bio: profileSections.bio,
    headline: profileSections.headline,
    photo,
    photoFocus: {
      x: Math.max(0, Math.min(100, Number(focus.x ?? 50))),
      y: Math.max(0, Math.min(100, Number(focus.y ?? 50))),
    },
    skills: profileSections.skills,
    expertise: profileSections.expertise,
    projects: profileSections.projects,
    achievements: profileSections.achievements,
    education: profileSections.education,
    links: professionalVisibility.links ? safeLinks : {},
    professionalVisibility,
    batch: String(raw.batch ?? ""),
    session:
      String(raw.session ?? "Session not set").trim() || "Session not set",
    memberSince: String(raw.memberSince ?? ""),
    order: Number(raw.order ?? index),
    visible: raw.visible === true,
  };
}
