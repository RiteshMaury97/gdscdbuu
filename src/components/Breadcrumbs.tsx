"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

const labels: Record<string, string> = {
  dashboard: "Dashboard",
  profile: "Profile",
  "my-events": "My events",
  "my-certificates": "My certificates",
  settings: "Settings",
  admin: "Admin",
  certificates: "Certificates",
  templates: "Templates",
  issue: "Issue certificate",
  events: "Events",
  members: "Members",
  subscribers: "Subscribers",
  contact: "Contact inbox",
  team: "Team",
  new: "New event",
  registrations: "Registrations",
};

function labelFor(segment: string) {
  if (labels[segment]) return labels[segment];
  if (/\d/.test(segment) || segment.length > 24) return "Details";
  return segment
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function Breadcrumbs() {
  const parts = usePathname().split("/").filter(Boolean);
  const crumbs = parts.map((part, index) => ({
    part,
    label: labelFor(part),
    href: `/${parts.slice(0, index + 1).join("/")}`,
    current: index === parts.length - 1,
  }));

  return (
    <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
      <ol className="flex min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap text-sm">
        {crumbs.map((crumb, index) => (
          <li
            key={crumb.href}
            className={`flex min-w-0 items-center gap-1.5 ${index < crumbs.length - 1 ? "hidden sm:flex" : ""}`}
          >
            {index > 0 && (
              <ChevronRight
                aria-hidden="true"
                className="size-3 shrink-0 text-mute"
              />
            )}
            {crumb.part === "admin" ? (
              <span className="rounded-full bg-gblue/10 px-2.5 py-1 text-xs font-semibold text-gblue">
                Admin
              </span>
            ) : crumb.current ? (
              <span
                aria-current="page"
                className="truncate font-medium text-ink"
              >
                {crumb.label}
              </span>
            ) : (
              <Link
                href={crumb.href}
                className="truncate text-mute hover:text-ink"
              >
                {crumb.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
