import { describe, expect, it } from "vitest";

import { Edition } from "@/interfaces/edition";
import { openNavEntries, openNavItems } from "@/lib/edition-nav";
import type { RoleNavEntry, RoleNavItem } from "@/types/role-nav";

const items = [
  { href: "/student/office-hours", label: "officeHours" },
  { href: "/assistant", label: "assistant" },
  { href: "/coordinator/programs", label: "programs" },
];

describe("openNavItems", () => {
  it("keeps only the pages the deployment serves, in order", () => {
    expect(openNavItems(Edition.Odtu, items)).toEqual([
      { href: "/student/office-hours", label: "officeHours" },
      { href: "/coordinator/programs", label: "programs" },
    ]);
    expect(openNavItems(Edition.Teknokent, items)).toEqual([
      { href: "/assistant", label: "assistant" },
      { href: "/coordinator/programs", label: "programs" },
    ]);
  });
});

function page(href: string, label: RoleNavItem["label"]): RoleNavItem {
  return { href, label, icon: "/admin/nav-home.svg", match: () => false };
}

describe("openNavEntries", () => {
  const home = page("/admin", "home");
  const officeHours = page("/student/office-hours", "officeHours");
  const users = page("/admin/users", "users");

  it("filters a group's pages and keeps the group in its place", () => {
    const entries: RoleNavEntry[] = [
      home,
      { label: "management", items: [users, officeHours] },
    ];

    expect(openNavEntries(Edition.Teknokent, entries)).toEqual([
      home,
      { label: "management", items: [users] },
    ]);
    expect(openNavEntries(Edition.Odtu, entries)).toEqual([
      home,
      { label: "management", items: [users, officeHours] },
    ]);
  });

  it("leaves out a group with no page open in the deployment, and a closed single page", () => {
    const entries: RoleNavEntry[] = [
      officeHours,
      home,
      { label: "management", items: [officeHours] },
    ];

    expect(openNavEntries(Edition.Teknokent, entries)).toEqual([home]);
  });
});
