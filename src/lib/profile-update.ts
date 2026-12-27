import type { StoredImage } from "@/lib/imagekit/types";
import {
  defaultProfessionalVisibility,
  type ProfessionalVisibility,
} from "./profile-visibility.ts";

export type PersonalProfileInput = {
  bio: string;
  headline: string;
  skills: string[];
  expertise: string[];
  projects: string[];
  achievements: string[];
  education: string;
  linkedin: string;
  github: string;
  portfolio: string;
  professionalVisibility: ProfessionalVisibility;
  hasProfessionalFields: boolean;
  photo: StoredImage | null;
};

function text(value: unknown, label: string, limit: number) {
  if (typeof value !== "string" || value.trim().length > limit)
    throw new Error(`${label} must be ${limit} characters or fewer.`);
  return value.trim();
}

function optionalText(value: unknown, label: string, limit: number) {
  return value === undefined ? "" : text(value, label, limit);
}

function list(value: unknown, label: string, maxItems: number, maxLength: number) {
  if (
    !Array.isArray(value) ||
    value.length > maxItems ||
    value.some((item) => typeof item !== "string" || item.trim().length > maxLength)
  )
    throw new Error(`${label} must contain up to ${maxItems} items of ${maxLength} characters or fewer.`);
  return [...new Set(value.map((item: string) => item.trim()).filter(Boolean))];
}

function safeUrl(value: string, label: string, allowedHosts?: string[]) {
  if (!value) return "";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Enter a valid ${label} URL starting with https://.`);
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (allowedHosts && !allowedHosts.includes(url.hostname.toLowerCase()))
  )
    throw new Error(`Enter a valid https:// ${label} URL.`);
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

export function parsePersonalProfileInput(
  value: unknown,
  uid: string,
): PersonalProfileInput {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Profile fields are invalid.");
  const data = value as Record<string, unknown>;
  const allowed = [
    "bio", "headline", "skills", "expertise", "projects", "achievements",
    "education", "linkedin", "github", "portfolio", "professionalVisibility", "photo",
  ];
  if (Object.keys(data).some((key) => !allowed.includes(key)))
    throw new Error("Only personal professional profile fields can be edited here.");

  const visibilityValue = data.professionalVisibility ?? defaultProfessionalVisibility;
  if (!visibilityValue || typeof visibilityValue !== "object" || Array.isArray(visibilityValue))
    throw new Error("Profile visibility settings are invalid.");
  const visibilityRecord = visibilityValue as Record<string, unknown>;
  if (Object.keys(visibilityRecord).some((key) => !(key in defaultProfessionalVisibility)))
    throw new Error("Profile visibility settings are invalid.");
  const professionalVisibility = Object.fromEntries(
    Object.keys(defaultProfessionalVisibility).map((key) => {
      const item = visibilityRecord[key];
      if (item !== undefined && typeof item !== "boolean")
        throw new Error("Profile visibility settings are invalid.");
      return [key, item ?? defaultProfessionalVisibility[key as keyof ProfessionalVisibility]];
    }),
  ) as ProfessionalVisibility;

  const linkedinRaw = optionalText(data.linkedin, "LinkedIn URL", 300);
  const githubRaw = optionalText(data.github, "GitHub URL", 300);
  const portfolioRaw = optionalText(data.portfolio, "Portfolio URL", 300);
  const linkedin = safeUrl(linkedinRaw, "LinkedIn", ["linkedin.com", "www.linkedin.com"]);
  if (linkedin && !/^https:\/\/(www\.)?linkedin\.com\/in\/[a-z0-9-_%]+\/?$/i.test(linkedin))
    throw new Error("Use a LinkedIn profile URL in the /in/ format.");
  const github = safeUrl(githubRaw, "GitHub", ["github.com", "www.github.com"]);
  if (github && !/^https:\/\/(www\.)?github\.com\/[a-z0-9-]+\/?$/i.test(github))
    throw new Error("Use a GitHub profile URL.");
  const portfolio = safeUrl(portfolioRaw, "portfolio");

  let photo: StoredImage | null = null;
  if (data.photo !== null && data.photo !== undefined) {
    if (typeof data.photo !== "object" || Array.isArray(data.photo))
      throw new Error("Profile photo is invalid.");
    const item = data.photo as Record<string, unknown>;
    const folder = `/gdg-dbuu/profiles/${uid}/`;
    if (
      typeof item.url !== "string" || !/^https:\/\/ik\.imagekit\.io\/[^ ]+$/.test(item.url) ||
      typeof item.fileId !== "string" || !item.fileId || item.fileId.length > 200 ||
      typeof item.filePath !== "string" || !item.filePath.startsWith(folder) ||
      typeof item.name !== "string" || !item.name || item.name.length > 120 ||
      typeof item.width !== "number" || !Number.isFinite(item.width) || item.width < 0 || item.width > 20000 ||
      typeof item.height !== "number" || !Number.isFinite(item.height) || item.height < 0 || item.height > 20000
    ) throw new Error("Profile photo is invalid.");
    photo = {
      url: item.url, fileId: item.fileId, filePath: item.filePath,
      name: item.name, width: item.width, height: item.height,
    };
  }

  return {
    bio: text(data.bio, "Bio", 200),
    headline: optionalText(data.headline, "Headline", 120),
    skills: list(data.skills, "Skills", 10, 40),
    expertise: data.expertise === undefined ? [] : list(data.expertise, "Expertise", 8, 40),
    projects: data.projects === undefined ? [] : list(data.projects, "Projects", 5, 160),
    achievements: data.achievements === undefined ? [] : list(data.achievements, "Achievements", 5, 160),
    education: optionalText(data.education, "Education", 160),
    linkedin, github, portfolio, professionalVisibility, photo,
    hasProfessionalFields: ["headline", "expertise", "projects", "achievements", "education", "github", "portfolio", "professionalVisibility"].some((key) => key in data),
  };
}
