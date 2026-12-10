export const MENTOR_ACCENT = "#26a4ff";

/** The accent an element inherits from its page; empty where the brand orange fallback applies. */
export function accentOf(element: Element) {
  return getComputedStyle(element).getPropertyValue("--ms-accent");
}

// A bare brand orange, e.g. `bg-[#e86f22]`: unlike `bg-[var(--ms-accent,#e86f22)]`, it ignores the role's accent.
const FIXED_ORANGE =
  /^\S*\[#(?:e86f22|ce5e19|fdebdd|fbe2d0|fff9f5|fff7f2|c85816|c95c18|f2b78f)\](?:\/\d+)?$/i;

/** The classes inside `root` that stay orange whatever the role. */
export function fixedOrangeClasses(root: Element) {
  return [root, ...root.querySelectorAll("*")].flatMap((element) =>
    [...element.classList].filter((name) => FIXED_ORANGE.test(name)),
  );
}
