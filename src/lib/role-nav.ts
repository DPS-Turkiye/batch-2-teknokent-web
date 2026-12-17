import type { RoleNavEntry, RoleNavGroup } from "@/types/role-nav";

export function isNavGroup(entry: RoleNavEntry): entry is RoleNavGroup {
  return "items" in entry;
}

/** A group's pill shows as the current section while any of its pages is open. */
export function isNavGroupActive(group: RoleNavGroup, path: string) {
  return group.items.some((item) => item.match(path));
}
