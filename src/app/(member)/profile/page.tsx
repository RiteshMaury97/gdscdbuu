import type { Metadata } from "next";
import PageHead from "@/components/PageHead";
import ProfileDashboard from "./_components/ProfileDashboard";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <>
      <PageHead
        title="Your profile"
        sub="Your GDG on Campus DBUU membership and student details."
      />
      <ProfileDashboard />
    </>
  );
}
