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

export type MemberRole = "member" | "core" | "lead" | "admin" | "superadmin";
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
    roles: ["member", "core", "lead", "admin", "superadmin"],
  },
  {
    label: "Profile",
    href: "/profile",
    icon: UserRound,
    roles: ["member", "core", "lead", "admin", "superadmin"],
  },
  {
    label: "My events",
    href: "/my-events",
    icon: CalendarDays,
    roles: ["member", "core", "lead", "admin", "superadmin"],
  },
  {
    label: "My certificates",
    href: "/my-certificates",
    icon: Award,
    roles: ["member", "core", "lead", "admin", "superadmin"],
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    roles: ["member", "core", "lead", "admin", "superadmin"],
  },
  {
    label: "My tasks",
    href: "/team/tasks",
    icon: ListChecks,
    roles: ["core", "lead", "superadmin"],
  },
  {
    label: "Personal todo",
    href: "/team/todo",
    icon: CheckSquare,
    roles: ["core", "lead", "admin", "superadmin"],
  },
  {
    label: "My productivity",
    href: "/team/productivity",
    icon: ChartNoAxesCombined,
    roles: ["core", "lead", "superadmin"],
  },
  {
    label: "Certificates",
    href: "/admin/certificates",
    icon: Award,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Events",
    href: "/admin/events",
    icon: CalendarDays,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Members",
    href: "/admin/members",
    icon: UsersRound,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Professional profiles",
    href: "/admin/member-profiles",
    icon: UserRound,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Contact inbox",
    href: "/admin/contact",
    icon: Mail,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Central activity",
    href: "/admin/activity",
    icon: Activity,
    roles: ["superadmin"],
  },
  {
    label: "Central sign-in",
    href: "/admin/sso",
    icon: KeyRound,
    roles: ["superadmin"],
  },
  {
    label: "Manage team tasks",
    href: "/admin/tasks",
    icon: ListChecks,
    roles: ["lead", "superadmin"],
  },
  {
    label: "Team productivity",
    href: "/admin/productivity",
    icon: ChartNoAxesCombined,
    roles: ["lead", "superadmin"],
  },
  {
    label: "Documents",
    href: "/admin/documents",
    icon: FileText,
    roles: ["admin", "superadmin"],
  },
  {
    label: "Offer letters",
    href: "/admin/offer-letters",
    icon: FileText,
    roles: ["admin", "superadmin"],
  },
  {
    label: "Invitations",
    href: "/admin/invitations",
    icon: MailPlus,
    roles: ["superadmin"],
  },
  {
    label: "Manage public team",
    href: "/admin/members/team",
    icon: UsersRound,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Event types",
    href: "/admin/master-data/event-types",
    icon: CalendarDays,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Event modes",
    href: "/admin/master-data/event-modes",
    icon: CalendarDays,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Team groups",
    href: "/admin/master-data/team-groups",
    icon: UsersRound,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Team sessions",
    href: "/admin/master-data/team-sessions",
    icon: CalendarDays,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Profile interests",
    href: "/admin/master-data/profile-interests",
    icon: UserRound,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Study years",
    href: "/admin/master-data/study-years",
    icon: UserRound,
    roles: ["lead", "admin", "superadmin"],
  },
  {
    label: "Subscribers",
    href: "/admin/subscribers",
    icon: Mail,
    roles: ["lead", "admin", "superadmin"],
  },
];

export function navigationFor(role: MemberRole) {
  return memberNavigation.filter((item) => item.roles.includes(role));
}
