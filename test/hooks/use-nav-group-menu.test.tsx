import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useNavGroupMenu } from "@/hooks/use-nav-group-menu";

describe("useNavGroupMenu", () => {
  it("opens and closes with toggle and close", () => {
    const { result } = renderHook(() => useNavGroupMenu("/admin"));
    expect(result.current.open).toBe(false);

    act(() => result.current.toggle());
    expect(result.current.open).toBe(true);
    act(() => result.current.toggle());
    expect(result.current.open).toBe(false);

    act(() => result.current.toggle());
    act(() => result.current.close());
    expect(result.current.open).toBe(false);
  });

  it("closes on a new route and stays closed when the user comes back", () => {
    const { result, rerender } = renderHook(
      ({ path }) => useNavGroupMenu(path),
      { initialProps: { path: "/admin" } },
    );
    act(() => result.current.toggle());

    rerender({ path: "/admin/users" });
    expect(result.current.open).toBe(false);

    rerender({ path: "/admin" });
    expect(result.current.open).toBe(false);
  });

  it("closes on Escape and ignores other keys", () => {
    const { result } = renderHook(() => useNavGroupMenu("/admin"));
    act(() => result.current.toggle());

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    });
    expect(result.current.open).toBe(true);

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(result.current.open).toBe(false);
  });
});
