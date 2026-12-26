import type { Metadata } from "next";
import DashboardOverview from "@/components/DashboardOverview";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Dashboard" };

type EventData = {
  title?: string;
  slug?: string;
  date?: string;
  place?: string;
  timeZone?: string;
  startAt?: { toDate?: () => Date };
  venue?: { name?: string };
};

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

  const certificates = Array.isArray(profile.certificates)
    ? profile.certificates
    : [];
  const latestCertificate = [...certificates].sort((a, b) =>
    String(b.date ?? "").localeCompare(String(a.date ?? "")),
  )[0];
  const attended = Array.isArray(profile.eventsAttended)
    ? profile.eventsAttended
    : [];

  let nextEvent:
    | { title: string; month: string; day: string; place: string; href: string }
    | undefined;
  try {
    const upcoming = await getAdminFirestore()
      .collection("platforms/gdg/events")
      .where("status", "==", "published")
      .get();
    const next = upcoming.docs
      .map(
        (doc) => ({ id: doc.id, ...doc.data() }) as EventData & { id: string },
      )
      .map((event) => ({
        event,
        start: event.startAt?.toDate?.() ?? new Date(event.date ?? ""),
      }))
      .filter(
        ({ start }) =>
          Number.isFinite(start.getTime()) && start.getTime() >= Date.now(),
      )
      .sort((a, b) => a.start.getTime() - b.start.getTime())[0];

    if (next) {
      const timeZone = next.event.timeZone || "Asia/Kolkata";
      nextEvent = {
        title: next.event.title || "Upcoming event",
        month: new Intl.DateTimeFormat("en-IN", {
          month: "short",
          timeZone,
        }).format(next.start),
        day: new Intl.DateTimeFormat("en-IN", {
          day: "2-digit",
          timeZone,
        }).format(next.start),
        place:
          next.event.venue?.name || next.event.place || "Details coming soon",
        href: next.event.slug
          ? `/events/${encodeURIComponent(next.event.slug)}`
          : "/events",
      };
    }
  } catch {
    nextEvent = undefined;
  }

  const createdAt = (
    profile.createdAt as { toDate?: () => Date } | undefined
  )?.toDate?.();
  const memberSince = createdAt
    ? new Intl.DateTimeFormat("en-IN", {
        month: "short",
        year: "numeric",
      }).format(createdAt)
    : "—";

  return (
    <DashboardOverview
      firstName={user.name.trim().split(/\s+/)[0] || "Member"}
      role={user.role}
      memberSince={memberSince}
      profileSteps={profileSteps}
      eventsAttended={attended.length}
      certificates={certificates.length}
      nextEvent={nextEvent}
      latestCertificate={
        latestCertificate
          ? {
              title: latestCertificate.title || "GDG certificate",
              date: latestCertificate.date || "Recently",
              href: latestCertificate.certId
                ? `/certificates/${encodeURIComponent(latestCertificate.certId)}`
                : "/my-certificates",
            }
          : undefined
      }
    />
  );
}
