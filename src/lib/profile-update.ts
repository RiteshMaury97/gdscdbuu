import type { StoredImage } from "@/lib/imagekit/types";

export type PersonalProfileInput = {
  bio: string;
  skills: string[];
  linkedin: string;
  photo: StoredImage | null;
};

export function parsePersonalProfileInput(
  value: unknown,
  uid: string,
): PersonalProfileInput {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Profile fields are invalid.");
  const data = value as Record<string, unknown>;
  if (
    Object.keys(data).some(
      (key) => !["bio", "skills", "linkedin", "photo"].includes(key),
    )
  )
    throw new Error(
      "Only photo, bio, skills, and LinkedIn can be edited here.",
    );
  const bio = typeof data.bio === "string" ? data.bio.trim() : null;
  const linkedin =
    typeof data.linkedin === "string" ? data.linkedin.trim() : null;
  if (
    bio === null ||
    bio.length > 200 ||
    linkedin === null ||
    linkedin.length > 300
  )
    throw new Error(
      "Enter a bio up to 200 characters and a LinkedIn URL up to 300 characters.",
    );
  if (linkedin) {
    let url: URL;
    try {
      url = new URL(linkedin);
    } catch {
      throw new Error("Enter a valid LinkedIn URL.");
    }
    if (
      url.protocol !== "https:" ||
      !["linkedin.com", "www.linkedin.com"].includes(url.hostname)
    )
      throw new Error(
        "Enter a LinkedIn URL beginning with https://www.linkedin.com/.",
      );
  }
  if (
    !Array.isArray(data.skills) ||
    data.skills.length > 10 ||
    data.skills.some(
      (item) => typeof item !== "string" || item.trim().length > 40,
    )
  )
    throw new Error("Choose up to 10 skills, each 40 characters or fewer.");
  const skills = [
    ...new Set(
      (data.skills as string[]).map((item) => item.trim()).filter(Boolean),
    ),
  ];
  let photo: StoredImage | null = null;
  if (data.photo !== null && data.photo !== undefined) {
    if (typeof data.photo !== "object" || Array.isArray(data.photo))
      throw new Error("Profile photo is invalid.");
    const item = data.photo as Record<string, unknown>;
    const folder = `/gdg-dbuu/profiles/${uid}/`;
    if (
      typeof item.url !== "string" ||
      !/^https:\/\/ik\.imagekit\.io\/[^ ]+$/.test(item.url) ||
      typeof item.fileId !== "string" ||
      !item.fileId ||
      item.fileId.length > 200 ||
      typeof item.filePath !== "string" ||
      !item.filePath.startsWith(folder) ||
      typeof item.name !== "string" ||
      !item.name ||
      item.name.length > 120 ||
      typeof item.width !== "number" ||
      !Number.isFinite(item.width) ||
      item.width < 0 ||
      item.width > 20000 ||
      typeof item.height !== "number" ||
      !Number.isFinite(item.height) ||
      item.height < 0 ||
      item.height > 20000
    )
      throw new Error("Profile photo is invalid.");
    photo = {
      url: item.url,
      fileId: item.fileId,
      filePath: item.filePath,
      name: item.name,
      width: item.width,
      height: item.height,
    };
  }
  return { bio, skills, linkedin, photo };
}
