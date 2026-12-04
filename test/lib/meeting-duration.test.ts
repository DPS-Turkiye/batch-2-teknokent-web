import { describe, expect, it } from "vitest";

import { CALENDAR_MEETING_DURATION_MINUTES } from "@/lib/const";
import {
  meetingDurationOptions,
  newMeetingDurationMinutes,
} from "@/lib/meeting-duration";

describe("newMeetingDurationMinutes", () => {
  it("takes the clicked slot's length over the mentor's default", () => {
    expect(newMeetingDurationMinutes(30, 45)).toBe(30);
  });

  it("takes the mentor's default when no slot was clicked", () => {
    expect(newMeetingDurationMinutes(null, 30)).toBe(30);
    expect(newMeetingDurationMinutes(undefined, 45)).toBe(45);
  });

  it("falls back to the fixed length only when neither is known", () => {
    expect(newMeetingDurationMinutes(null, undefined)).toBe(
      CALENDAR_MEETING_DURATION_MINUTES,
    );
    expect(newMeetingDurationMinutes(0, 0)).toBe(
      CALENDAR_MEETING_DURATION_MINUTES,
    );
  });

  it("ignores a length that is not a whole positive number of minutes", () => {
    expect(newMeetingDurationMinutes(-30, 30)).toBe(30);
    expect(newMeetingDurationMinutes(22.5, 45)).toBe(45);
  });
});

describe("meetingDurationOptions", () => {
  it("offers the usual lengths", () => {
    expect(meetingDurationOptions(30)).toEqual([30, 45, 60, 90]);
  });

  it("keeps an unusual length selectable, in order", () => {
    expect(meetingDurationOptions(20)).toEqual([20, 30, 45, 60, 90]);
    expect(meetingDurationOptions(120)).toEqual([30, 45, 60, 90, 120]);
  });
});
