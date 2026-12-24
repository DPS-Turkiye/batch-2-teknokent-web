import { afterEach, describe, expect, it, vi } from "vitest";

import { isAtLeastWide } from "@/lib/viewport";

describe("isAtLeastWide", () => {
  afterEach(() => vi.restoreAllMocks());

  it("asks the browser about the given width", () => {
    const matchMedia = vi
      .spyOn(window, "matchMedia")
      .mockImplementation((query) =>
        Object.assign(new EventTarget(), {
          matches: query === "(min-width: 1024px)",
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
        }),
      );

    expect(isAtLeastWide(1024)).toBe(true);
    expect(isAtLeastWide(1280)).toBe(false);
    expect(matchMedia).toHaveBeenCalledTimes(2);
  });
});
