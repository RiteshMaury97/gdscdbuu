import type { User } from "firebase/auth";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { StoredImage } from "@/lib/imagekit/types";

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
  skills: string[];
  interests: string[];
  github: string;
  linkedin: string;
  portfolio: string;
  role: MemberRole;
  status: "active" | "suspended";
  newsletter: boolean;
  eventsAttended: string[];
  certificates: Certificate[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

export type EditableProfile = Pick<
  UserProfile,
  | "displayName"
  | "phone"
  | "enrollmentNo"
  | "course"
  | "branch"
  | "year"
  | "section"
  | "bio"
  | "skills"
  | "interests"
  | "github"
  | "linkedin"
  | "portfolio"
  | "newsletter"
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
    skills: [],
    interests: [],
    github: "",
    linkedin: "",
    portfolio: "",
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
  const profile = { ...defaults(user), ...saved } as UserProfile;
  const fields = [
    "uid",
    "role",
    "phone",
    "enrollmentNo",
    "course",
    "branch",
    "year",
    "section",
    "bio",
    "skills",
    "interests",
    "github",
    "linkedin",
    "portfolio",
    "newsletter",
    "eventsAttended",
    "certificates",
    "createdAt",
    "updatedAt",
  ];
  if (fields.some((field) => !(field in saved))) {
    await setDoc(reference, {
      ...profile,
      createdAt: profile.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const migrated = await getDoc(reference);
    return { ...profile, ...migrated.data() } as UserProfile;
  }
  return profile;
}

export async function saveUserProfile(
  user: User,
  profile: EditableProfile,
  current: UserProfile,
) {
  const reference = doc(db, "platforms/gdg/users", user.uid);
  const batch = writeBatch(db);
  batch.set(
    reference,
    {
      uid: user.uid,
      displayName: profile.displayName,
      email: current.email,
      photoURL: current.photoURL,
      ...(current.photo ? { photo: current.photo } : {}),
      phone: profile.phone,
      enrollmentNo: profile.enrollmentNo,
      course: profile.course,
      branch: profile.branch,
      year: profile.year,
      section: profile.section,
      bio: profile.bio,
      skills: profile.skills,
      interests: profile.interests,
      github: profile.github,
      linkedin: profile.linkedin,
      portfolio: profile.portfolio,
      role: current.role,
      newsletter: profile.newsletter,
      eventsAttended: current.eventsAttended,
      certificates: current.certificates,
      createdAt: current.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  await batch.commit();
  if (profile.newsletter !== current.newsletter) {
    const response = await fetch("/api/newsletter/member", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: profile.newsletter }),
    });
    const result = (await response.json()) as { message?: string };
    if (!response.ok)
      throw new Error(
        result.message || "Newsletter preference could not be updated.",
      );
  }
}
