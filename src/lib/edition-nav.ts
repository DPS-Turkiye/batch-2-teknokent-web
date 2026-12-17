import type { Edition } from "@/interfaces/edition";
import { isPathOpenIn } from "@/lib/edition";
import { isNavGroup } from "@/lib/role-nav";
import type { RoleNavEntry } from "@/types/role-nav";

/**
 * The menu items whose page this deployment serves. A page tree the other edition owns answers 404 here, so its
 * menu item would be a dead end.
 */
export function openNavItems<Item extends { href: string }>(
  edition: Edition,
  items: readonly Item[],
): Item[] {
  return items.filter((item) => isPathOpenIn(edition, item.href));
}

/** {@link openNavItems} for a menu with groups: a group keeps its open pages and is left out when none is left. */
export function openNavEntries(
  edition: Edition,
  entries: readonly RoleNavEntry[],
): RoleNavEntry[] {
  return entries.flatMap<RoleNavEntry>((entry) => {
    if (!isNavGroup(entry)) return openNavItems(edition, [entry]);
    const items = openNavItems(edition, entry.items);
    return items.length > 0 ? [{ ...entry, items }] : [];
  });
}
