"use client";

import Link from "next/link";
import { ChevronDown, Plus } from "lucide-react";
import Dropdown from "@/components/Dropdown";

const actions = [
  { href: "/admin/events/new", label: "New event" },
  { href: "/admin/certificates/issue", label: "Issue certificate" },
  { href: "/admin/certificates/templates/new", label: "New certificate template" },
  { href: "/admin/members", label: "Manage members" },
  { href: "/admin/subscribers", label: "Manage subscribers" },
];

export default function QuickCreateMenu({
  role,
}: {
  role: string;
}) {
  if (!(["admin", "lead", "superadmin"] as string[]).includes(role))
    return null;

  return (
    <Dropdown
      label="Create new"
      width="w-60"
      triggerClassName="flex h-10 items-center gap-2 rounded-full border border-border bg-card px-3 text-sm font-medium hover:bg-wash sm:px-4"
      trigger={
        <>
          <Plus aria-hidden="true" className="size-4" />
          <span className="hidden sm:inline">New</span>
          <ChevronDown aria-hidden="true" className="size-3 text-mute" />
        </>
      }
    >
      {(close) => (
        <nav aria-label="Create new" className="py-2">
          <p className="px-4 pb-1 text-xs font-medium uppercase tracking-wide text-mute">
            Quick create
          </p>
          {actions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              onClick={close}
              className="block px-4 py-2.5 text-sm hover:bg-wash"
            >
              {action.label}
            </Link>
          ))}
        </nav>
      )}
    </Dropdown>
  );
}
