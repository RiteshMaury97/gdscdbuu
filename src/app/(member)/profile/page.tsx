import type { Metadata } from "next";
import ProfileDashboard from "./_components/ProfileDashboard";
import { getMasterData } from "@/lib/master-data.server";
import { requireUser } from "@/lib/auth/server";
import OnboardingProfileForm from "./_components/OnboardingProfileForm";
import type { StoredImage } from "@/lib/imagekit/types";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  if (user.profile.onboardingStatus === "profile-incomplete") {
    const storedPhoto =
      user.profile.photo &&
      typeof user.profile.photo === "object" &&
      typeof (user.profile.photo as { url?: unknown }).url === "string"
        ? (user.profile.photo as StoredImage)
        : null;
    return (
      <OnboardingProfileForm
        uid={user.uid}
        name={String(user.profile.displayName ?? user.name)}
        bio={String(user.profile.bio ?? "")}
        skills={
          Array.isArray(user.profile.skills)
            ? user.profile.skills.filter(
                (item): item is string => typeof item === "string",
              )
            : []
        }
        linkedin={String(user.profile.linkedin ?? "")}
        photo={storedPhoto}
      />
    );
  }
  const interests = await getMasterData("profile-interests");
  return <ProfileDashboard interestOptions={interests} />;
}
