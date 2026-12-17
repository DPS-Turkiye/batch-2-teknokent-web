"use client";

import type { ReactNode } from "react";

import { RoleFrame } from "@/components/common/role-frame";
import { UserRole } from "@/interfaces/session";
import { EMAIL_CENTER_ENABLED, EmailCenterPath } from "@/lib/email-center";
import type { RoleNavEntry } from "@/types/role-nav";

/** Five sections stay on the bar; the rarer admin pages sit under "Yönetim". */
const NAV: RoleNavEntry[] = [
  {
    href: "/admin",
    label: "home",
    icon: "/admin/nav-home.svg",
    match: (path) => path === "/admin",
  },
  {
    href: "/admin/programs",
    label: "programs",
    icon: "/admin/nav-folder.svg",
    match: (path) => path.startsWith("/admin/programs"),
  },
  {
    href: "/admin/mentorships",
    label: "mentorships",
    icon: "/admin/nav-lamp.svg",
    match: (path) => path.startsWith("/admin/mentorships"),
  },
  {
    href: "/admin/meetings",
    label: "meetings",
    icon: "/admin/nav-calendar.svg",
    match: (path) => path.startsWith("/admin/meetings"),
  },
  {
    href: "/admin/reporting",
    label: "reporting",
    icon: "/admin/nav-chart.svg",
    match: (path) => path.startsWith("/admin/reporting"),
  },
  {
    label: "management",
    items: [
      {
        href: "/admin/users",
        label: "users",
        icon: "/admin/nav-users.svg",
        match: (path) => path.startsWith("/admin/users"),
      },
      {
        href: "/admin/institutions",
        label: "institutions",
        icon: "/admin/nav-building.svg",
        match: (path) => path.startsWith("/admin/institutions"),
      },
      {
        href: "/admin/feedback",
        label: "feedback",
        icon: "/admin/nav-mail.svg",
        match: (path) => path.startsWith("/admin/feedback"),
      },
      ...(EMAIL_CENTER_ENABLED
        ? [
            {
              href: EmailCenterPath.Admin,
              label: "emails" as const,
              icon: "/admin/nav-mail.svg",
              match: (path: string) => path.startsWith(EmailCenterPath.Admin),
            },
          ]
        : []),
    ],
  },
];

const ADMIN_ONLY = [UserRole.Admin];

export function AdminFrame({ children }: { children: ReactNode }) {
  return (
    <RoleFrame
      allowedRoles={ADMIN_ONLY}
      homeHref="/admin"
      menuLabel="adminMenu"
      nav={NAV}
    >
      {children}
    </RoleFrame>
  );
}
