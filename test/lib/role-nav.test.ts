import { describe, expect, it } from "vitest";

import { isNavGroup, isNavGroupActive } from "@/lib/role-nav";
import type { RoleNavGroup, RoleNavItem } from "@/types/role-nav";

const users: RoleNavItem = {
  href: "/admin/users",
  label: "users",
  icon: "/admin/nav-users.svg",
  match: (path) => path.startsWith("/admin/users"),
};
const feedback: RoleNavItem = {
  href: "/admin/feedback",
  label: "feedback",
  icon: "/admin/nav-mail.svg",
  match: (path) => path.startsWith("/admin/feedback"),
};
const management: RoleNavGroup = {
  label: "management",
  items: [users, feedback],
};

describe("isNavGroup", () => {
  it("tells a group of pages from a single page", () => {
    expect(isNavGroup(management)).toBe(true);
    expect(isNavGroup(users)).toBe(false);
  });
});

describe("isNavGroupActive", () => {
  it("is active while any of the group's pages is open", () => {
    expect(isNavGroupActive(management, "/admin/users/mentors")).toBe(true);
    expect(isNavGroupActive(management, "/admin/feedback")).toBe(true);
  });

  it("is not active on a page outside the group, or with no pages", () => {
    expect(isNavGroupActive(management, "/admin/reporting")).toBe(false);
    expect(
      isNavGroupActive({ label: "management", items: [] }, "/admin/users"),
    ).toBe(false);
  });
});
