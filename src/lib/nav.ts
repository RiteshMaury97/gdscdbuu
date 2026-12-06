export type MemberRole = "member" | "lead" | "admin";
export const memberNavigation = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: "⌂",
    roles: ["member", "lead", "admin"],
  },
  {
    label: "Profile",
    href: "/profile",
    icon: "◉",
    roles: ["member", "lead", "admin"],
  },
  {
    label: "My events",
    href: "/my-events",
    icon: "▦",
    roles: ["member", "lead", "admin"],
  },
  {
    label: "My certificates",
    href: "/my-certificates",
    icon: "◇",
    roles: ["member", "lead", "admin"],
  },
  {
    label: "Settings",
    href: "/settings",
    icon: "⚙",
    roles: ["member", "lead", "admin"],
  },
  {
    label: "Certificates",
    href: "/admin/certificates",
    icon: "◇",
    roles: ["lead", "admin"],
  },
  {
    label: "Events",
    href: "/admin/events",
    icon: "▦",
    roles: ["lead", "admin"],
  },
  {
    label: "Members",
    href: "/admin/members",
    icon: "♙",
    roles: ["lead", "admin"],
  },
  {
    label: "Subscribers",
    href: "/admin/subscribers",
    icon: "✉",
    roles: ["lead", "admin"],
  },
] as const;
