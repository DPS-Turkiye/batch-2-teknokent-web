import { describe, expect, it } from "vitest";

import {
  MeetingCadence,
  MeetingListStatus,
} from "@/interfaces/coordinator-meetings";
import { MeetingFeedbackSide } from "@/interfaces/program-report";
import {
  EMPTY_MEETING_FILTERS,
  isValidMeetingRange,
  MEETING_LIST_PAGE_SIZE,
  MEETING_LIST_STATUSES,
  meetingListParams,
  meetingRatingRows,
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
  it("accepts no range, one end, a single day and an ordered range", () => {
    expect(isValidMeetingRange(null, null)).toBe(true);
    expect(isValidMeetingRange("2026-11-01", null)).toBe(true);
    expect(isValidMeetingRange(null, "2026-11-30")).toBe(true);
    expect(isValidMeetingRange("2026-11-01", "2026-11-01")).toBe(true);
    expect(isValidMeetingRange("2026-11-01", "2026-11-30")).toBe(true);
  });

  it("refuses a range that ends before it starts", () => {
    expect(isValidMeetingRange("2026-11-30", "2026-11-01")).toBe(false);
  });

  it("refuses the years the backend refuses, such as one still being typed", () => {
    expect(isValidMeetingRange("0002-11-01", "2026-11-30")).toBe(false);
    expect(isValidMeetingRange("1999-12-31", null)).toBe(false);
    expect(isValidMeetingRange(null, "2101-01-01")).toBe(false);
    expect(isValidMeetingRange("2000-01-01", "2100-12-31")).toBe(true);
    expect(isValidMeetingRange("not-a-day", null)).toBe(false);
  });
});

describe("MEETING_LIST_STATUSES", () => {
  it("offers every status the backend can send", () => {
    expect([...MEETING_LIST_STATUSES].sort()).toEqual(
      Object.values(MeetingListStatus).sort(),
    );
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

describe("meetingRatingRows", () => {
  it("labels a team's scores with the team's questions and skips a score out of range", () => {
    const rows = meetingRatingRows({
      side: MeetingFeedbackSide.Mentee,
      scores: [5, 0, 4],
      submittedAt: "2026-11-10T09:00:00Z",
    });

    expect(rows.map((row) => row.rating)).toEqual([5, 4]);
    expect(rows.every((row) => row.labelKey.startsWith("questions."))).toBe(
      true,
    );
  });

  it("labels a mentor's scores with the mentor's questions", () => {
    const rows = meetingRatingRows({
      side: MeetingFeedbackSide.Mentor,
      scores: [3],
      submittedAt: "2026-11-10T09:00:00Z",
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]?.labelKey.startsWith("mentorQuestions.")).toBe(true);
  });
});
