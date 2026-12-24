/** Whether the window is at least this many CSS pixels wide; false on the server. */
export function isAtLeastWide(px: number) {
  return (
    typeof window !== "undefined" &&
    window.matchMedia(`(min-width: ${String(px)}px)`).matches
  );
}
