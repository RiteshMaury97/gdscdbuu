import Link from "next/link";
import type { ReactNode } from "react";
import Brackets from "@/components/Brackets";
import type { DashboardRoleData } from "@/lib/dashboard.server";
import {
  Award,
  ArrowRight,
  CalendarDays,
  Check,
  Settings,
  UserRound,
} from "lucide-react";

export type DashboardStep = { label: string; done: boolean; href: string };

export type DashboardOverviewProps = {
  firstName: string;
  role: string;
  memberSince: string;
  profileSteps: DashboardStep[];
  eventsAttended: number;
  roleData: DashboardRoleData;
  rolePanels?: ReactNode;
  certificateNotice?: ReactNode;
};

const roleStyles: Record<string, { color: string; ink: string }> = {
  member: { color: "bg-gblue", ink: "text-on-blue" },
  core: { color: "bg-ggreen", ink: "text-on-blue" },
  lead: { color: "bg-gyellow", ink: "text-ink" },
  admin: { color: "bg-gred", ink: "text-on-red" },
  superadmin: { color: "bg-gblue", ink: "text-on-blue" },
};

const quickLinks = [
  {
    label: "Edit profile",
    href: "/profile",
    icon: UserRound,
    color: "text-gblue",
  },
  {
    label: "My events",
    href: "/my-events",
    icon: CalendarDays,
    color: "text-gred",
  },
  {
    label: "Certificates",
    href: "/my-certificates",
    icon: Award,
    color: "text-gyellow",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    color: "text-ggreen",
  },
];

export default function DashboardOverview(props: DashboardOverviewProps) {
  const doneCount = props.profileSteps.filter((step) => step.done).length;
  const completion = Math.round(
    (doneCount / Math.max(props.profileSteps.length, 1)) * 100,
  );
  const profileComplete = completion === 100;
  const journey = [
    { label: "Join", done: true },
    { label: "Complete profile", done: profileComplete },
    { label: "Attend an event", done: props.eventsAttended > 0 },
    {
      label: "Earn a certificate",
      done: props.roleData.certificates.length > 0,
    },
  ];
  const currentStep = journey.findIndex((step) => !step.done);
  const roleStyle = roleStyles[props.role] ?? roleStyles.member;

  return (
    <div className="w-full space-y-5 px-4 py-6 sm:px-7 lg:px-9 lg:py-8">
      <header className="overflow-hidden rounded-2xl border border-line bg-card">
        <div aria-hidden="true" className="flex h-1">
          <span className="flex-1 bg-gblue" />
          <span className="flex-1 bg-gred" />
          <span className="flex-1 bg-gyellow" />
          <span className="flex-1 bg-ggreen" />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-5 px-5 py-6 sm:px-8 sm:py-8">
          <div>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${roleStyle.color} ${roleStyle.ink}`}
            >
              {props.role}
            </span>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Welcome back, {props.firstName}
            </h1>
            <p className="mt-2 text-sm leading-6 text-mute">
              Your GDG membership, events and progress in one place.
            </p>
          </div>
          <Brackets className="hidden h-12 sm:block" />
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          [String(props.eventsAttended), "Events attended", "border-t-gblue"],
          [
            String(props.roleData.certificates.length),
            "Certificates",
            "border-t-gyellow",
          ],
          [props.memberSince, "Member since", "border-t-ggreen"],
        ].map(([value, label, accent]) => (
          <div
            key={label}
            className={`rounded-2xl border border-line border-t-4 ${accent} bg-card p-4 sm:p-5`}
          >
            <dd className="text-xl font-semibold capitalize text-ink sm:text-2xl">
              {value}
            </dd>
            <dt className="mt-1 text-xs text-mute sm:text-sm">{label}</dt>
          </div>
        ))}
      </dl>

      {props.rolePanels}

      <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
        <section
          className="rounded-2xl border border-line bg-card p-5 sm:p-6"
          aria-label="Your GDG journey"
        >
          <h2 className="text-lg font-semibold text-ink">Your GDG journey</h2>
          <ol className="mt-4 space-y-3">
            {journey.map((step, index) => (
              <li
                key={step.label}
                aria-current={index === currentStep ? "step" : undefined}
                className="flex items-center gap-3"
              >
                <span
                  className={`grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-medium ${step.done ? `${["bg-gblue", "bg-gred", "bg-gyellow", "bg-ggreen"][index]} border-transparent ${index === 2 ? "text-on-yellow" : "text-on-blue"}` : "border-line text-mute"}`}
                >
                  {step.done ? (
                    <Check
                      aria-hidden="true"
                      className="dashboard-step-pop size-4"
                    />
                  ) : (
                    index + 1
                  )}
                </span>
                <span
                  className={`text-sm ${step.done ? "text-mute" : "font-medium text-ink"}`}
                >
                  {step.label}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="rounded-2xl border border-line bg-card p-5 sm:p-6"
          aria-label="Profile progress"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-gblue">Profile progress</p>
              <h2 className="mt-1 text-xl font-semibold text-ink">
                {profileComplete
                  ? "Your profile is complete"
                  : "Finish setting up"}
              </h2>
              <p className="mt-1 text-sm text-mute">
                {profileComplete
                  ? "You’re ready to register for events."
                  : "Add a few details so events can match your interests."}
              </p>
            </div>
            <span className="rounded-full bg-gblue/10 px-3 py-1 text-xs font-semibold text-gblue">
              {completion}%
            </span>
          </div>
          <div
            className="my-4 flex gap-1"
            role="progressbar"
            aria-valuenow={completion}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Profile completion"
          >
            {props.profileSteps.map((step, index) => (
              <span
                key={step.label}
                className={`h-1.5 flex-1 rounded-full ${step.done ? `dashboard-progress-fill ${["bg-gblue", "bg-gred", "bg-gyellow", "bg-ggreen"][index % 4]}` : "bg-wash"}`}
              />
            ))}
          </div>
          <ul className="divide-y divide-line">
            {props.profileSteps.map((step) => (
              <li key={step.label}>
                <Link
                  href={step.href}
                  className="flex items-center gap-3 py-2.5 text-sm text-ink hover:text-gblue"
                >
                  <span
                    className={`size-4 rounded-full border-2 ${step.done ? "border-ggreen bg-ggreen" : "border-line bg-card"}`}
                    aria-hidden="true"
                  />
                  <span className={step.done ? "text-mute line-through" : ""}>
                    {step.label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {!profileComplete && (
            <Link
              href="/profile"
              className="mt-4 inline-flex rounded-full bg-gblue px-5 py-2.5 text-sm font-medium text-on-blue"
            >
              Finish setting up
            </Link>
          )}
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="flex flex-col rounded-2xl border border-line bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-ink">
                Upcoming events
              </h2>
              <p className="mt-1 text-sm text-mute">
                Interest matches appear first.
              </p>
            </div>
            <Link
              href="/events"
              className="shrink-0 text-sm font-semibold text-gblue hover:underline"
            >
              See more events
            </Link>
          </div>
          <ul className="mt-4 grid flex-1 gap-3 sm:grid-cols-2">
            {props.roleData.upcomingEvents.map((event) => (
              <li key={event.id}>
                <Link
                  href={event.href}
                  className="block h-full rounded-xl bg-wash p-4 hover:ring-1 hover:ring-gblue"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-gblue">
                      {event.date}
                    </span>
                    {event.interestMatch && (
                      <span className="rounded-full bg-ggreen/10 px-2 py-0.5 text-[11px] font-semibold text-ggreen">
                        Matches your interests
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-semibold text-ink">{event.title}</h3>
                  <p className="mt-1 text-sm text-mute">{event.place}</p>
                </Link>
              </li>
            ))}
            {!props.roleData.upcomingEvents.length && (
              <li className="grid min-h-36 place-content-center rounded-xl bg-wash p-6 text-center sm:col-span-2">
                <CalendarDays
                  aria-hidden="true"
                  className="mx-auto size-7 text-mute"
                />
                <p className="mt-2 font-medium text-ink">
                  No upcoming events yet
                </p>
                <p className="text-sm text-mute">
                  New workshops are added every month.
                </p>
              </li>
            )}
          </ul>
        </section>

        <section className="flex flex-col rounded-2xl border border-line bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-ink">
              Latest certificate
            </h2>
            <Award aria-hidden="true" className="size-6 text-gyellow" />
          </div>
          {props.roleData.latestCertificate ? (
            <div className="my-4 flex-1 rounded-xl border border-line bg-wash p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-ggreen">
                Valid certificate
              </p>
              <h3 className="mt-2 text-lg font-semibold text-ink">
                {props.roleData.latestCertificate.title}
              </h3>
              <p className="mt-1 text-sm text-mute">
                Issued {props.roleData.latestCertificate.date}
              </p>
            </div>
          ) : (
            <div className="my-4 grid flex-1 place-content-center rounded-xl border border-dashed border-line p-6 text-center">
              <p className="font-medium text-ink">
                Your first certificate goes here
              </p>
              <p className="mt-1 text-sm text-mute">
                Certificates appear here after the organisers issue them.
              </p>
            </div>
          )}
          <Link
            href={props.roleData.latestCertificate?.href ?? "/my-certificates"}
            className="inline-flex items-center gap-1 self-start rounded-full border border-line px-4 py-2 text-sm font-semibold text-gblue hover:bg-wash"
          >
            View certificates{" "}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </section>
      </div>

      {props.role !== "member" && (
        <section aria-label="Quick links">
          <h2 className="mb-3 mt-2 font-semibold text-ink">Quick links</h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {quickLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 text-sm font-medium text-ink hover:border-gblue"
                >
                  <span className={link.color}>
                    <link.icon aria-hidden="true" className="size-5" />
                  </span>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {props.certificateNotice}
    </div>
  );
}
