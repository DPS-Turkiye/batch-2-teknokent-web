import { describe, expect, it } from "vitest";

import type { MentorAvailabilitySlot } from "@/interfaces/mentor";
import { CALENDAR_MEETING_DURATION_MINUTES } from "@/lib/const";
import {
  meetingDurationOptions,
  mentorMeetingDurationMinutes,
  newMeetingDurationMinutes,
  requestMeetingDurationMinutes,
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

describe("requestMeetingDurationMinutes", () => {
  it("uses the mentor's default for a request meeting, not the fixed 45", () => {
    expect(requestMeetingDurationMinutes(null, 30)).toBe(30);
  });

  it("keeps a known slot length first", () => {
    expect(requestMeetingDurationMinutes(20, 30)).toBe(20);
  });

  it("falls back to 45, not the calendar's 60, when nothing is known", () => {
    expect(requestMeetingDurationMinutes(null, undefined)).toBe(45);
    expect(requestMeetingDurationMinutes(0, null)).toBe(45);
  });
});

describe("mentorMeetingDurationMinutes", () => {
  const slot = (
    durationMinutes: number,
    booked: boolean,
  ): MentorAvailabilitySlot => ({
    id: `slot-${String(durationMinutes)}`,
    startsAt: "2026-12-09T07:00:00Z",
    durationMinutes,
    booked,
  });

  it("takes the first free slot's length", () => {
    expect(
      mentorMeetingDurationMinutes([slot(60, true), slot(30, false)], 45),
    ).toBe(30);
  });

  it("takes the mentor's default when every slot is booked or none is published", () => {
    expect(mentorMeetingDurationMinutes([slot(60, true)], 30)).toBe(30);
    expect(mentorMeetingDurationMinutes([], 30)).toBe(30);
  });
});
