import Link from "next/link";
import { getAdminFirestore, requireUser } from "@/lib/auth/server";

export default async function DashboardPage() {
  const user = await requireUser();
  const fields = [
    "phone",
    "enrollmentNo",
    "course",
    "branch",
    "year",
    "section",
    "bio",
  ];
  const completed = fields.filter((field) =>
    Boolean(user.profile[field]),
  ).length;
  const progress = Math.round((completed / fields.length) * 100);
  const certificates = Array.isArray(user.profile.certificates)
    ? user.profile.certificates
    : [];
  const latestCertificate = [...certificates].sort((a, b) =>
    String(b.date ?? "").localeCompare(String(a.date ?? "")),
  )[0];
  let nextEvent: { title?: string; date?: string; place?: string; timeZone?: string; startAt?: { toDate?: () => Date }; venue?: { name?: string } } | null = null;
  try {
    const upcoming = await getAdminFirestore()
      .collection("events")
      .where("status", "==", "published")
      .get();
    const next = upcoming.docs
      .map((doc) => doc.data())
      .filter((event) => {
        const start = event.startAt?.toDate?.().getTime?.() ?? new Date(event.date ?? "").getTime();
        return Number.isFinite(start) && start >= Date.now();
      })
      .sort((a, b) => {
        const start = (event: typeof a) => event.startAt?.toDate?.().getTime?.() ?? new Date(event.date ?? "").getTime();
        return start(a) - start(b);
      })[0];
    nextEvent = next ?? null;
  } catch { nextEvent = null; }
  return (
    <div className="space-y-7">
      <div>
        <p className="text-sm text-mute">Your member space</p>
        <h1 className="mt-1 text-3xl font-semibold">
          Welcome back, {user.name.split(" ")[0]}
        </h1>
        <p className="mt-2 text-mute">
          Here’s what’s happening with your GDG membership.
        </p>
      </div>
      {progress < 100 && (
        <section className="rounded-2xl border border-border bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-gblue">Profile progress</p>
              <h2 className="mt-1 text-xl font-semibold">
                Complete your profile
              </h2>
              <p className="mt-1 text-sm text-mute">
                Add your student details to keep your membership up to date.
              </p>
            </div>
            <span className="rounded-full bg-gblue/10 px-3 py-1 text-sm font-medium text-gblue">
              {progress}%
            </span>
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-wash">
            <div
              className="h-full rounded-full bg-gblue"
              style={{ width: `${progress}%` }}
            />
          </div>
          <Link
            href="/profile"
            className="mt-4 inline-flex rounded-full bg-gblue px-5 py-2 text-sm font-medium text-white"
          >
            Complete profile
          </Link>
        </section>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-2xl border border-border bg-white p-6">
          <p className="text-sm text-mute">Your next event</p>
          <h2 className="mt-2 text-xl font-semibold">
            {nextEvent?.title ?? "No upcoming events yet"}
          </h2>
          <p className="mt-2 text-sm text-mute">
            {nextEvent ? [nextEvent.startAt?.toDate?.().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: nextEvent.timeZone ?? "Asia/Kolkata" }) ?? nextEvent.date, nextEvent.venue?.name ?? nextEvent.place].filter(Boolean).join(" · ") : "Explore the events page for the latest chapter activities."}
          </p>
          <Link
            href="/events"
            className="mt-5 inline-flex text-sm font-medium text-gblue"
          >
            Browse events →
          </Link>
        </section>
        <section className="rounded-2xl border border-border bg-white p-6">
          <p className="text-sm text-mute">Latest certificate</p>
          <h2 className="mt-2 text-xl font-semibold">
            {latestCertificate?.title ?? "Keep building"}
          </h2>
          <p className="mt-2 text-sm text-mute">
            {latestCertificate ? `Issued ${latestCertificate.date || "recently"}.` : "Certificates you earn will show up here."}
          </p>
          <Link
            href={latestCertificate?.certId ? `/certificates/${encodeURIComponent(latestCertificate.certId)}` : "/my-certificates"}
            className="mt-5 inline-flex text-sm font-medium text-gblue"
          >
            View certificates →
          </Link>
        </section>
      </div>
      <section>
        <h2 className="text-lg font-semibold">Quick links</h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {[
            ["Edit profile", "/profile"],
            ["My events", "/my-events"],
            ["My certificates", "/my-certificates"],
            ["Settings", "/settings"],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="rounded-full border border-border bg-white px-4 py-2 text-sm hover:border-gblue"
            >
              {label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
