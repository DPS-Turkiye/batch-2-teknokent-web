import { describe, expect, it } from "vitest";

import type { MentorAvailabilityWeek } from "@/interfaces/mentor";
import {
  canConfirmWeek,
  opensAvailabilityEditor,
  showsWeekPrompt,
} from "@/lib/availability-week";

function week(
  overrides: Partial<MentorAvailabilityWeek> = {},
): MentorAvailabilityWeek {
  return {
    weekStart: "2026-12-07",
    weekEnd: "2026-12-13",
    confirmedAt: null,
    dismissedAt: null,
    promptDue: true,
    ...overrides,
  };
}

describe("availability week", () => {
  it("opens the editor only for the e-mail link's value", () => {
    expect(opensAvailabilityEditor("edit")).toBe(true);
    expect(opensAvailabilityEditor("EDIT")).toBe(false);
    expect(opensAvailabilityEditor("")).toBe(false);
    expect(opensAvailabilityEditor(null)).toBe(false);
  });

  it("prompts when the backend asks, on every page", () => {
    expect(showsWeekPrompt(week(), "/mentor-dashboard", false)).toBe(true);
    expect(showsWeekPrompt(week(), "/mentor-dashboard/calendar", false)).toBe(
      true,
    );
    expect(showsWeekPrompt(week(), "/mentor-profile", false)).toBe(true);
    expect(
      showsWeekPrompt(week({ promptDue: false }), "/mentor-dashboard", false),
    ).toBe(false);
    expect(showsWeekPrompt(undefined, "/mentor-dashboard", false)).toBe(false);
  });

  it("stays away while the e-mail's link has the editor open on the profile page", () => {
    expect(showsWeekPrompt(week(), "/mentor-profile", true)).toBe(false);
    expect(showsWeekPrompt(week(), "/mentor-dashboard", true)).toBe(true);
  });

  it("offers the confirm until this week's times are confirmed", () => {
    expect(canConfirmWeek(week())).toBe(true);
    expect(canConfirmWeek(week({ dismissedAt: "2026-12-08T08:00:00Z" }))).toBe(
      true,
    );
    expect(canConfirmWeek(week({ confirmedAt: "2026-12-08T08:00:00Z" }))).toBe(
      false,
    );
    expect(canConfirmWeek(undefined)).toBe(false);
  });
});
