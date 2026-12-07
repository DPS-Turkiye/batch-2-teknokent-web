import { describe, expect, it } from "vitest";

import CoordinatorMeetingsPage from "@/app/coordinator/meetings/page";
import { CoordinatorMeetingsView } from "@/components/coordinator/meetings-view";

describe("coordinator meetings page", () => {
  it("shows the shared meetings list; the backend decides which programs it covers", () => {
    expect(CoordinatorMeetingsPage().type).toBe(CoordinatorMeetingsView);
  });
});
