"use client";

import Link from "next/link";
import Brackets from "@/components/Brackets";
import {
  ArrowRight,
  Award,
  CalendarDays,
  Check,
  Settings,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export type DashboardStep = { label: string; done: boolean; href: string };

export type DashboardOverviewProps = {
  firstName: string;
  role: string;
  memberSince: string;
  profileSteps: DashboardStep[];
  eventsAttended: number;
  certificates: number;
  nextEvent?: {
    title: string;
    date: string;
    place: string;
    href: string;
  };
  latestCertificate?: { title: string; date: string; href: string };
};

const stepColors = ["bg-gblue", "bg-gred", "bg-gyellow", "bg-ggreen"];
const stepBorders = [
  "border-gblue",
  "border-gred",
  "border-gyellow",
  "border-ggreen",
];
const quickLinks: {
  label: string;
  href: string;
  color: string;
  icon: LucideIcon;
  iconColor: string;
}[] = [
  {
    label: "Edit profile",
    href: "/profile",
    color: "border-gblue",
    icon: UserRound,
    iconColor: "text-gblue",
  },
  {
    label: "My events",
    href: "/my-events",
    color: "border-gred",
    icon: CalendarDays,
    iconColor: "text-gred",
  },
  {
    label: "Certificates",
    href: "/my-certificates",
    color: "border-gyellow",
    icon: Award,
    iconColor: "text-gyellow",
  },
  {
    label: "Settings",
    href: "/settings",
    color: "border-ggreen",
    icon: Settings,
    iconColor: "text-ggreen",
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
    { label: "Earn a certificate", done: props.certificates > 0 },
  ];
  const currentStep = journey.findIndex((step) => !step.done);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <section className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div>
          <p className="text-sm text-mute">Your member space</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
            Welcome back, {props.firstName}
          </h1>
          <p className="mt-1 text-mute">
            Here’s what’s happening with your GDG membership.
          </p>
        </div>
        <Brackets className="hidden h-12 sm:block" />
      </section>

      <section
        className="rounded-2xl border border-border bg-card p-5 sm:p-6"
        aria-label="Your GDG journey"
      >
        <p className="text-sm text-mute">Your GDG journey</p>
        <ol className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-4">
          {journey.map((step, index) => (
            <li
              key={step.label}
              aria-current={index === currentStep ? "step" : undefined}
            >
              <div
                className={`h-1.5 rounded-full ${step.done ? stepColors[index] : "bg-wash"}`}
              />
              <div className="mt-2 flex items-center gap-2.5">
                <span
                  className={`grid size-8 shrink-0 place-items-center rounded-full border-2 text-sm font-medium ${step.done ? `${stepColors[index]} border-transparent ${index === 2 ? "text-on-yellow" : "text-on-blue"}` : index === currentStep ? `${stepBorders[index]} text-ink` : "border-border text-mute"}`}
                  aria-hidden="true"
                >
                  {step.done ? (
                    <Check aria-hidden="true" className="size-4" />
                  ) : (
                    index + 1
                  )}
                </span>
                <p
                  className={`text-sm ${index === currentStep ? "font-medium text-ink" : "text-mute"}`}
                >
                  {step.label}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-gblue">Profile progress</p>
              <h2 className="text-xl font-semibold">
                {profileComplete
                  ? "Your profile is complete"
                  : "Finish setting up"}
              </h2>
              <p className="text-sm text-mute">
                {profileComplete
                  ? "You’re ready to register for events."
                  : "Four quick details unlock event registration."}
              </p>
            </div>
            <span className="rounded-full bg-gblue/10 px-3 py-1 text-xs font-medium text-gblue">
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
                className={`h-1.5 flex-1 rounded-full ${step.done ? stepColors[index % stepColors.length] : "bg-wash"}`}
              />
            ))}
          </div>
          <ul>
            {props.profileSteps.map((step, index) => (
              <li key={step.label} className="border-t border-border">
                <Link
                  href={step.href}
                  className="flex items-center gap-3 py-2.5 text-sm hover:text-gblue"
                >
                  <span
                    className={`size-4 rounded-full border-2 ${stepBorders[index % stepBorders.length]} ${step.done ? stepColors[index % stepColors.length] : "bg-card"}`}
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
              className="mt-4 inline-flex rounded-full bg-gblue px-5 py-2 text-sm font-medium text-on-blue hover:bg-gblue/90"
            >
              Complete profile
            </Link>
          )}
        </section>

        <dl className="grid grid-cols-2 content-start gap-3">
          {[
            [String(props.eventsAttended), "Events attended"],
            [String(props.certificates), "Certificates"],
            [props.memberSince, "Member since"],
            [props.role, "Your role"],
          ].map(([value, label]) => (
            <div
              key={label}
              className="rounded-xl border border-line bg-wash p-4 shadow-sm"
            >
              <dd className="text-2xl font-semibold capitalize">{value}</dd>
              <dt className="text-xs text-mute">{label}</dt>
            </div>
          ))}
        </dl>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm text-mute">Your next event</p>
          <div className="mt-2 flex items-center gap-4">
            <div className="flex h-16 min-w-28 flex-none items-center justify-center rounded-xl border border-dashed border-border px-3 text-sm font-semibold text-ink">
              <span className="text-sm font-semibold">
                {props.nextEvent?.date ?? "—"}
              </span>
            </div>
            <div>
              <h2 className="font-semibold">
                {props.nextEvent?.title ?? "No upcoming events yet"}
              </h2>
              <p className="text-sm text-mute">
                {props.nextEvent?.place ??
                  "New workshops are added every month."}
              </p>
            </div>
          </div>
          <Link
            href={props.nextEvent?.href ?? "/events"}
            className="mt-3 inline-block text-sm font-medium text-gblue hover:underline"
          >
            {props.nextEvent ? "View event" : "Browse events"}
            <ArrowRight aria-hidden="true" className="ml-1 inline size-4" />
          </Link>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm text-mute">Latest certificate</p>
          <div className="mt-2 flex items-center gap-4">
            <div
              className="flex h-16 w-24 flex-none items-center justify-center rounded-lg border border-dashed border-border text-gyellow"
              aria-hidden="true"
            >
              <Award aria-hidden="true" className="size-7" />
            </div>
            <div>
              <h2 className="font-semibold">
                {props.latestCertificate?.title ?? "Keep building"}
              </h2>
              <p className="text-sm text-mute">
                {props.latestCertificate
                  ? `Issued ${props.latestCertificate.date}`
                  : "Certificates you earn will show up here."}
              </p>
            </div>
          </div>
          <Link
            href={props.latestCertificate?.href ?? "/my-certificates"}
            className="mt-3 inline-block text-sm font-medium text-gblue hover:underline"
          >
            View certificates{" "}
            <ArrowRight aria-hidden="true" className="ml-1 inline size-4" />
          </Link>
        </section>
      </div>

      <section>
        <h2 className="mb-3 mt-2 font-semibold">Quick links</h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {quickLinks.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={`flex items-center gap-3 rounded-b-xl border border-border border-t-4 ${link.color} bg-card px-4 py-3 text-sm font-medium text-ink hover:bg-wash`}
              >
                <span className={link.iconColor}>
                  <link.icon aria-hidden="true" className="size-5" />
                </span>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
