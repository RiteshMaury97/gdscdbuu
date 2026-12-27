import type { LucideIcon } from "lucide-react";
import {
  Award,
  Activity,
  CalendarDays,
  ChartNoAxesCombined,
  CheckSquare,
  FileText,
  LayoutDashboard,
  KeyRound,
  ListChecks,
  Mail,
  MailPlus,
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
    label: "Required documents",
    href: "/team/documents",
    icon: FileText,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "Offer letters",
    href: "/team/offer-letter",
    icon: FileText,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "Privacy policy",
    href: "/team/privacy-policy",
    icon: FileText,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "Terms and conditions",
    href: "/team/terms-and-conditions",
    icon: FileText,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "Team tasks",
    href: "/team/tasks",
    icon: ListChecks,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "Personal todo",
    href: "/team/todo",
    icon: CheckSquare,
    roles: ["member", "core", "lead", "admin"],
  },
  {
    label: "Productivity",
    href: "/team/productivity",
    icon: ChartNoAxesCombined,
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
    label: "Professional profiles",
    href: "/admin/member-profiles",
    icon: UserRound,
    roles: ["lead", "admin"],
  },
  {
    label: "Contact inbox",
    href: "/admin/contact",
    icon: Mail,
    roles: ["lead", "admin"],
  },
  {
    label: "Central activity",
    href: "/admin/activity",
    icon: Activity,
    roles: ["admin"],
  },
  {
    label: "Central sign-in",
    href: "/admin/sso",
    icon: KeyRound,
    roles: ["admin"],
  },
  {
    label: "Team tasks",
    href: "/admin/tasks",
    icon: ListChecks,
    roles: ["lead", "admin"],
  },
  {
    label: "Productivity overview",
    href: "/admin/productivity",
    icon: ChartNoAxesCombined,
    roles: ["lead", "admin"],
  },
  {
    label: "Documents",
    href: "/admin/documents",
    icon: FileText,
    roles: ["admin"],
  },
  {
    label: "Offer letters",
    href: "/admin/offer-letters",
    icon: FileText,
    roles: ["admin"],
  },
  {
    label: "Invitations",
    href: "/admin/invitations",
    icon: MailPlus,
    roles: ["admin"],
  },
  {
    label: "Manage public team",
    href: "/admin/members/team",
    icon: UsersRound,
    roles: ["lead", "admin"],
  },
  {
    label: "Event types",
    href: "/admin/master-data/event-types",
    icon: CalendarDays,
    roles: ["lead", "admin"],
  },
  {
    label: "Event modes",
    href: "/admin/master-data/event-modes",
    icon: CalendarDays,
    roles: ["lead", "admin"],
  },
  {
    label: "Team groups",
    href: "/admin/master-data/team-groups",
    icon: UsersRound,
    roles: ["lead", "admin"],
  },
  {
    label: "Team sessions",
    href: "/admin/master-data/team-sessions",
    icon: CalendarDays,
    roles: ["lead", "admin"],
  },
  {
    label: "Profile interests",
    href: "/admin/master-data/profile-interests",
    icon: UserRound,
    roles: ["lead", "admin"],
  },
  {
    label: "Study years",
    href: "/admin/master-data/study-years",
    icon: UserRound,
    roles: ["lead", "admin"],
  },
  {
    label: "Subscribers",
    href: "/admin/subscribers",
    icon: Mail,
    roles: ["lead", "admin"],
  },
];
