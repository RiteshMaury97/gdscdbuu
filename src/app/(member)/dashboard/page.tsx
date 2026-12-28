import type { Metadata } from "next";
import DashboardOverview from "@/components/DashboardOverview";
import CertificateNotice from "./_components/CertificateNotice";
import RolePanels from "./_components/RolePanels";
import { getDashboardRoleData } from "@/lib/dashboard.server";
import { formatDate } from "@/lib/date";
import { requireUser } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const profile = user.profile;
  const interests = Array.isArray(profile.interests) ? profile.interests : [];
  const profileSteps = [
    {
      label: "Add your enrollment number",
      done: Boolean(profile.enrollmentNo),
    },
    {
      label: "Choose your course and branch",
      done: Boolean(profile.course && profile.branch),
    },
    { label: "Pick your interests", done: interests.length > 0 },
    {
      label: "Link GitHub or LinkedIn",
      done: Boolean(profile.github || profile.linkedin),
    },
  ].map((step) => ({ ...step, href: "/profile" }));
  const attended = Array.isArray(profile.eventsAttended)
    ? profile.eventsAttended
    : [];
  const createdAt = (
    profile.createdAt as { toDate?: () => Date } | undefined
  )?.toDate?.();
  const roleData = await getDashboardRoleData({
    uid: user.uid,
    role: user.role,
    profile: profile as Record<string, unknown>,
  });

  return (
    <DashboardOverview
      firstName={user.name.trim().split(/\s+/)[0] || "Member"}
      role={user.role}
      memberSince={formatDate(createdAt)}
      profileSteps={profileSteps}
      eventsAttended={attended.length}
      roleData={roleData}
      rolePanels={
        user.role !== "member" ? (
          <RolePanels role={user.role} data={roleData} />
        ) : undefined
      }
      certificateNotice={
        roleData.newCertificate ? (
          <CertificateNotice certificate={roleData.newCertificate} />
        ) : undefined
      }
    />
  );
}
