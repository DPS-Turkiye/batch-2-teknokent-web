import { describe, expect, it } from "vitest";

import { MeetingCancelCategory, MeetingStatus } from "@/interfaces/meeting";
import {
  cancelMeetingPayload,
  isCancellableMeeting,
  MEETING_CANCEL_CATEGORIES,
} from "@/lib/meeting-cancel";

const now = new Date("2026-12-07T12:00:00Z");

describe("isCancellableMeeting", () => {
  it("lets a planned meeting that has not started be cancelled", () => {
    expect(
      isCancellableMeeting(
        {
          status: MeetingStatus.Scheduled,
          scheduledAt: "2026-12-07T12:01:00Z",
        },
        now,
      ),
    ).toBe(true);
  });

  it("refuses one that has started, so it goes through held or no-show", () => {
    expect(
      isCancellableMeeting(
        {
          status: MeetingStatus.Scheduled,
          scheduledAt: "2026-12-07T12:00:00Z",
        },
        now,
      ),
    ).toBe(false);
  });

  it("refuses a meeting that is no longer planned or whose start cannot be read", () => {
    for (const status of [MeetingStatus.Cancelled, MeetingStatus.Completed]) {
      expect(
        isCancellableMeeting(
          { status, scheduledAt: "2026-12-08T12:00:00Z" },
          now,
        ),
      ).toBe(false);
    }
    expect(
      isCancellableMeeting(
        { status: MeetingStatus.Scheduled, scheduledAt: "soon" },
        now,
      ),
    ).toBe(false);
  });
});

describe("cancelMeetingPayload", () => {
  it("waits for a category", () => {
    expect(cancelMeetingPayload(null, "not")).toBeNull();
  });

  it("sends the trimmed note, and leaves a blank one out", () => {
    expect(
      cancelMeetingPayload(MeetingCancelCategory.Emergency, "  Acil iş  "),
    ).toEqual({ category: MeetingCancelCategory.Emergency, note: "Acil iş" });
    expect(cancelMeetingPayload(MeetingCancelCategory.Other, "   ")).toEqual({
      category: MeetingCancelCategory.Other,
    });
  });
});

describe("MEETING_CANCEL_CATEGORIES", () => {
  it("lists every category once, with Other last", () => {
    expect(MEETING_CANCEL_CATEGORIES).toHaveLength(
      Object.values(MeetingCancelCategory).length,
    );
    expect(new Set(MEETING_CANCEL_CATEGORIES)).toEqual(
      new Set(Object.values(MeetingCancelCategory)),
    );
    expect(MEETING_CANCEL_CATEGORIES.at(-1)).toBe(MeetingCancelCategory.Other);
  });
});
