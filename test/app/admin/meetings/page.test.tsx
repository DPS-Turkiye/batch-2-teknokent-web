import { describe, expect, it } from "vitest";

import AdminMeetingsPage from "@/app/admin/meetings/page";
import { CoordinatorMeetingsView } from "@/components/coordinator/meetings-view";

describe("admin meetings page", () => {
  it("shows the shared meetings list; the backend decides which programs it covers", () => {
    expect(AdminMeetingsPage().type).toBe(CoordinatorMeetingsView);
  });
});
