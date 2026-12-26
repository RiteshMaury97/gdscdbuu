import type { LucideIcon } from "lucide-react";
import {
  Award,
  CalendarDays,
  Inbox,
  LayoutDashboard,
  Mail,
  Settings,
  UserRound,
  UsersRound,
} from "lucide-react";

export type MemberRole = "member" | "core" | "lead" | "admin";
type MemberNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  roles: readonly MemberRole[];
};

export const memberNavigation: readonly MemberNavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "Profile",
    href: "/profile",
    icon: UserRound,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "My events",
    href: "/my-events",
    icon: CalendarDays,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "My certificates",
    href: "/my-certificates",
    icon: Award,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "Certificates",
    href: "/admin/certificates",
    icon: Award,
    roles: ["lead", "admin"],
  },
  {
    label: "Events",
    href: "/admin/events",
    icon: CalendarDays,
    roles: ["lead", "admin"],
  },
  {
    label: "Members",
    href: "/admin/members",
    icon: UsersRound,
    roles: ["lead", "admin"],
  },
  {
    label: "Manage public team",
    href: "/admin/members/team",
    icon: UsersRound,
    roles: ["lead", "admin"],
  },
  {
    label: "Subscribers",
    href: "/admin/subscribers",
    icon: Mail,
    roles: ["lead", "admin"],
  },
  {
    label: "Contact inbox",
    href: "/admin/contact",
    icon: Inbox,
    roles: ["lead", "admin"],
  },
];
