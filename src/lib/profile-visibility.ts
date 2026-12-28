export type ProfessionalVisibility = {
  bio: boolean;
  skills: boolean;
  links: boolean;
  projects: boolean;
  achievements: boolean;
  education: boolean;
};

export const defaultProfessionalVisibility: ProfessionalVisibility = {
  bio: true,
  skills: true,
  links: true,
  projects: false,
  achievements: false,
  education: false,
};

export function applyProfessionalVisibility(
  content: {
    bio: string;
    headline: string;
    skills: string[];
    expertise: string[];
    projects: string[];
    achievements: string[];
    education: string;
  },
  visibility: ProfessionalVisibility,
) {
  return {
    bio: visibility.bio ? content.bio : "",
    headline: visibility.bio ? content.headline : "",
    skills: visibility.skills ? content.skills : [],
    expertise: visibility.skills ? content.expertise : [],
    projects: visibility.projects ? content.projects : [],
    achievements: visibility.achievements ? content.achievements : [],
    education: visibility.education ? content.education : "",
  };
}

export function profileCompletion(input: {
  photo?: unknown;
  headline?: string;
  bio?: string;
  skills?: string[];
  expertise?: string[];
  linkedin?: string;
  github?: string;
  portfolio?: string;
}) {
  const checks = [
    Boolean(input.photo),
    Boolean(input.headline?.trim()),
    Boolean(input.bio?.trim()),
    Boolean(input.skills?.length || input.expertise?.length),
    Boolean(input.linkedin || input.github || input.portfolio),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export function canReviewProfessionalProfile(input: {
  actorRole: string;
  actorUid: string;
  memberUid: string;
  actorGroup?: string;
  memberGroup?: string;
}) {
  if (input.actorRole === "admin" || input.actorRole === "superadmin")
    return true;
  return Boolean(
    input.actorRole === "lead" &&
    input.actorGroup &&
    input.memberGroup === input.actorGroup &&
    input.memberUid,
  );
}
