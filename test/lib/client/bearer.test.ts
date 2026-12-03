import { beforeEach, describe, expect, it, vi } from "vitest";

import { optionalBearerHeader } from "@/lib/client/bearer";
import { currentIdToken } from "@/lib/firebase/auth";

vi.mock("@/lib/firebase/auth", () => ({ currentIdToken: vi.fn() }));

beforeEach(() => {
  vi.mocked(currentIdToken).mockReset();
});

describe("optionalBearerHeader", () => {
  it("sends the tab's own token", async () => {
    vi.mocked(currentIdToken).mockResolvedValue("token-1");

    await expect(optionalBearerHeader()).resolves.toEqual({
      Authorization: "Bearer token-1",
    });
  });

  it("sends no header in a tab without a Firebase sign-in, leaving the call to the session cookie", async () => {
    vi.mocked(currentIdToken).mockResolvedValue(null);

    await expect(optionalBearerHeader()).resolves.toEqual({});
  });
});
