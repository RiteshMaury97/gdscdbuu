import type { Metadata } from "next";
import ProfileDashboard from "./_components/ProfileDashboard";
import { getMasterData } from "@/lib/master-data.server";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const [interests, studyYears] = await Promise.all([
    getMasterData("profile-interests"),
    getMasterData("study-years"),
  ]);
  return (
    <ProfileDashboard interestOptions={interests} studyYears={studyYears} />
  );
}
