import type { Metadata } from "next";
import ProfileDashboard from "./_components/ProfileDashboard";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return <ProfileDashboard />;
}
