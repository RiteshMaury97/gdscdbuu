import type { User } from "firebase/auth";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { StoredImage } from "@/lib/imagekit/types";
import { defaultProfessionalVisibility, type ProfessionalVisibility } from "@/lib/profile-visibility";
export { defaultProfessionalVisibility } from "@/lib/profile-visibility";

export type MemberRole = "member" | "core" | "lead" | "admin";

export type Certificate = {
  title: string;
  date: string;
  url?: string;
  certId?: string;
};

export type UserProfile = {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  photo?: StoredImage;
  phone: string;
  enrollmentNo: string;
  course: string;
  branch: string;
  year: number;
  section: string;
  bio: string;
  headline: string;
  skills: string[];
  expertise: string[];
  projects: string[];
  achievements: string[];
  education: string;
  interests: string[];
  github: string;
  linkedin: string;
  portfolio: string;
  professionalVisibility: ProfessionalVisibility;
  role: MemberRole;
  status: "active" | "suspended";
  newsletter: boolean;
  eventsAttended: string[];
  certificates: Certificate[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

export type { ProfessionalVisibility } from "@/lib/profile-visibility";

export type EditableProfile = Pick<
  UserProfile,
  | "bio"
  | "headline"
  | "skills"
  | "expertise"
  | "projects"
  | "achievements"
  | "education"
  | "linkedin"
  | "github"
  | "portfolio"
  | "professionalVisibility"
>;

function defaults(user: User): UserProfile {
  return {
    uid: user.uid,
    displayName: user.displayName ?? "",
    email: user.email ?? "",
    photoURL: user.photoURL ?? "",
    phone: "",
    enrollmentNo: "",
    course: "",
    branch: "",
    year: 0,
    section: "",
    bio: "",
    headline: "",
    skills: [],
    expertise: [],
    projects: [],
    achievements: [],
    education: "",
    interests: [],
    github: "",
    linkedin: "",
    portfolio: "",
    professionalVisibility: defaultProfessionalVisibility,
    role: "member",
    status: "active",
    newsletter: false,
    eventsAttended: [],
    certificates: [],
    createdAt: null,
    updatedAt: null,
  };
}

export async function getUserProfile(user: User): Promise<UserProfile> {
  const reference = doc(db, "platforms/gdg/users", user.uid);
  const snapshot = await getDoc(reference);

  if (!snapshot.exists()) {
    const initial = defaults(user);
    await setDoc(reference, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = await getDoc(reference);
    return { ...initial, ...created.data() } as UserProfile;
  }

  const saved = snapshot.data();
  // Older member documents can omit fields such as `role`. Firestore rules
  // reserve those fields for trusted server code, so normalize missing values
  // in memory instead of trying to migrate the document from the client.
  return {
    ...defaults(user),
    ...saved,
    professionalVisibility: {
      ...defaultProfessionalVisibility,
      ...(saved.professionalVisibility ?? {}),
    },
  } as UserProfile;
}

export async function saveUserProfile(
  profile: EditableProfile,
  photo: StoredImage | null,
) {
  const response = await fetch("/api/profile/update", {
    method: "PUT",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...profile, photo }),
  });
  const result = (await response.json().catch(() => ({}))) as {
    error?: string;
  };
  if (!response.ok)
    throw new Error(result.error ?? "Profile could not be updated.");
}
