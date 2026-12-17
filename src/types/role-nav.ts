import type messages from "@/messages/tr.json";

export type RoleNavLabel = keyof (typeof messages)["roleFrame"]["nav"];

/** One page in a role frame's pill menu. */
export type RoleNavItem = {
  href: string;
  label: RoleNavLabel;
  icon: string;
  match: (path: string) => boolean;
  /** Shown but not yet clickable: the screen has a design but no page yet. */
  disabled?: boolean;
  /** Clickable, with a "Yakında" chip: the page says what is coming and when it isn't here yet. */
  soon?: boolean;
};

/** Pages folded under one pill that opens a list, so a long menu still fits on one row. */
export type RoleNavGroup = {
  label: RoleNavLabel;
  items: RoleNavItem[];
};

export type RoleNavEntry = RoleNavItem | RoleNavGroup;
