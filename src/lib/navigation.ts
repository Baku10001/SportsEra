import { ROLES } from "@/lib/constants";

export type NavIcon =
  | "dashboard"
  | "events"
  | "students"
  | "teams"
  | "registrations"
  | "imports"
  | "schedule"
  | "matches"
  | "reports"
  | "notifications"
  | "audit"
  | "users"
  | "settings";

export type NavItem = {
  label: string;
  href: string;
  icon: NavIcon;
  roles?: string[];
  exact?: boolean;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

const ALL_STAFF = [
  ROLES.SUPER_ADMIN,
  ROLES.ORGANIZER,
  ROLES.COORDINATOR,
  ROLES.SCOREKEEPER,
];
const ADMINS = [ROLES.SUPER_ADMIN, ROLES.ORGANIZER, ROLES.COORDINATOR];

export function navigationForRole(role: string): NavGroup[] {
  const groups: NavGroup[] = [
    {
      label: "Championship",
      items: [
        {
          label: "Overview",
          href: "/admin",
          icon: "dashboard",
          roles: ADMINS,
          exact: true,
        },
        { label: "Events", href: "/admin/events", icon: "events", roles: ADMINS },
        {
          label: "Students",
          href: "/admin/students",
          icon: "students",
          roles: ADMINS,
        },
        { label: "Teams", href: "/admin/teams", icon: "teams", roles: ADMINS },
        {
          label: "Registrations",
          href: "/admin/registrations",
          icon: "registrations",
          roles: ADMINS,
        },
        {
          label: "Data imports",
          href: "/admin/imports",
          icon: "imports",
          roles: [ROLES.SUPER_ADMIN, ROLES.ORGANIZER, ROLES.COORDINATOR],
        },
      ],
    },
    {
      label: "Competition",
      items: [
        {
          label: "Schedule control",
          href: "/admin/schedule",
          icon: "schedule",
          roles: ADMINS,
        },
        {
          label: "Matches & scoring",
          href: "/admin/matches",
          icon: "matches",
          roles: ALL_STAFF,
        },
        {
          label: "Reports",
          href: "/admin/reports",
          icon: "reports",
          roles: [ROLES.SUPER_ADMIN, ROLES.ORGANIZER, ROLES.COORDINATOR],
        },
      ],
    },
    {
      label: "Operations",
      items: [
        {
          label: "Notifications",
          href: "/admin/notifications",
          icon: "notifications",
          roles: ALL_STAFF,
        },
        {
          label: "Audit log",
          href: "/admin/audit",
          icon: "audit",
          roles: [ROLES.SUPER_ADMIN, ROLES.ORGANIZER],
        },
      ],
    },
    {
      label: "Administration",
      items: [
        {
          label: "Staff & users",
          href: "/admin/users",
          icon: "users",
          roles: [ROLES.SUPER_ADMIN],
        },
        {
          label: "Settings",
          href: "/admin/settings",
          icon: "settings",
          roles: ALL_STAFF,
        },
      ],
    },
  ];

  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.roles || item.roles.includes(role)
      ),
    }))
    .filter((group) => group.items.length > 0);
}
