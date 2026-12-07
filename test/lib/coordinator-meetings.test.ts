import { describe, expect, it } from "vitest";

import {
  MeetingCadence,
  MeetingListStatus,
} from "@/interfaces/coordinator-meetings";
import {
  EMPTY_MEETING_FILTERS,
  isValidMeetingRange,
  MEETING_LIST_PAGE_SIZE,
  MEETING_LIST_STATUSES,
  meetingListParams,
  meetingStatusCount,
  meetingStatusTone,
  meetingTypeKeys,
} from "@/lib/coordinator-meetings";
import { MentorMeetingMode } from "@/types/mentor-request";

describe("meetingListParams", () => {
  it("sends only the page and its size when no filter is set", () => {
    expect(meetingListParams(EMPTY_MEETING_FILTERS)).toEqual({
      page: 0,
      size: MEETING_LIST_PAGE_SIZE,
    });
  });

  it("sends every filter that is set", () => {
    expect(
      meetingListParams({
        from: "2026-11-01",
        to: "2026-11-30",
        programId: "program-1",
        mentorId: "mentor-1",
        status: MeetingListStatus.NoShow,
        page: 2,
      }),
    ).toEqual({
      page: 2,
      size: MEETING_LIST_PAGE_SIZE,
      from: "2026-11-01",
      to: "2026-11-30",
      programId: "program-1",
      mentorId: "mentor-1",
      status: MeetingListStatus.NoShow,
    });
  });
});

describe("isValidMeetingRange", () => {
  it("accepts a single day and an ordered range", () => {
    expect(isValidMeetingRange("2026-11-01", "2026-11-01")).toBe(true);
    expect(isValidMeetingRange("2026-11-01", "2026-11-30")).toBe(true);
  });

  it("refuses an empty end and a range that ends before it starts", () => {
    expect(isValidMeetingRange("", "2026-11-30")).toBe(false);
    expect(isValidMeetingRange("2026-11-01", "")).toBe(false);
    expect(isValidMeetingRange("2026-11-30", "2026-11-01")).toBe(false);
  });
});

describe("meetingStatusTone", () => {
  it("gives every status its own tone", () => {
    expect(MEETING_LIST_STATUSES.map(meetingStatusTone)).toEqual([
      "blue",
      "green",
      "amber",
      "red",
      "neutral",
    ]);
  });
});

describe("meetingStatusCount", () => {
  it("reads a status's count and is zero when the backend sent none", () => {
    const counts = [{ status: MeetingListStatus.Held, count: 4 }];
    expect(meetingStatusCount(counts, MeetingListStatus.Held)).toBe(4);
    expect(meetingStatusCount(counts, MeetingListStatus.Cancelled)).toBe(0);
  });
});

describe("meetingTypeKeys", () => {
  it("names where and how often a meeting happens", () => {
    expect(
      meetingTypeKeys(MentorMeetingMode.Online, MeetingCadence.Single),
    ).toEqual(["online", "single"]);
    expect(
      meetingTypeKeys(MentorMeetingMode.InPerson, MeetingCadence.Regular),
    ).toEqual(["inPerson", "regular"]);
  });

  it("leaves out what the meeting does not say instead of guessing", () => {
    expect(meetingTypeKeys(MentorMeetingMode.NoPreference, null)).toEqual([]);
    expect(meetingTypeKeys(null, MeetingCadence.Regular)).toEqual(["regular"]);
  });
});
