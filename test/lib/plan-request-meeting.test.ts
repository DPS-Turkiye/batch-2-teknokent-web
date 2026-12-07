import { describe, expect, it } from "vitest";

import { MeetingStatus } from "@/interfaces/meeting";
import {
  PlanMeetingIssue,
  planMeetingIssue,
  planMeetingPayload,
} from "@/lib/plan-request-meeting";

const now = new Date("2026-09-08T09:00:00");

describe("planMeetingIssue", () => {
  it("asks for a day and a time on the hour or half hour", () => {
    expect(planMeetingIssue({ date: "", time: "" }, now)).toBe(
      PlanMeetingIssue.Incomplete,
    );
    expect(planMeetingIssue({ date: "2026-09-10", time: "" }, now)).toBe(
      PlanMeetingIssue.Incomplete,
    );
    expect(planMeetingIssue({ date: "2026-09-10", time: "10:15" }, now)).toBe(
      PlanMeetingIssue.Incomplete,
    );
  });

  it("refuses a time that has already started", () => {
    expect(planMeetingIssue({ date: "2026-09-08", time: "09:00" }, now)).toBe(
      PlanMeetingIssue.Past,
    );
    expect(planMeetingIssue({ date: "2026-09-07", time: "18:00" }, now)).toBe(
      PlanMeetingIssue.Past,
    );
  });

  it("refuses a time that started seconds ago", () => {
    expect(
      planMeetingIssue(
        { date: "2026-09-08", time: "09:00" },
        new Date("2026-09-08T09:00:30"),
      ),
    ).toBe(PlanMeetingIssue.Past);
  });

  it("accepts a time later today, without the proposals' 4-hour lead", () => {
    expect(
      planMeetingIssue({ date: "2026-09-08", time: "09:30" }, now),
    ).toBeNull();
  });
});

describe("planMeetingPayload", () => {
  it("builds a scheduled meeting at the mentor's length with the trimmed Meet link", () => {
    expect(
      planMeetingPayload(
        { date: "2026-09-10", time: "10:00" },
        "  https://meet.google.com/abc-defg-hij ",
        true,
        now,
        30,
      ),
    ).toEqual({
      scheduledAt: "2026-09-10T07:00:00.000Z",
      durationMinutes: 30,
      status: MeetingStatus.Scheduled,
      meetLink: "https://meet.google.com/abc-defg-hij",
      transcribeRequested: true,
    });
  });

  it("leaves the link out when none was entered", () => {
    expect(
      planMeetingPayload(
        { date: "2026-09-10", time: "10:00" },
        " ",
        false,
        now,
        45,
      ),
    ).toEqual({
      scheduledAt: "2026-09-10T07:00:00.000Z",
      durationMinutes: 45,
      status: MeetingStatus.Scheduled,
      transcribeRequested: false,
    });
  });

  it("returns nothing while the time cannot be booked", () => {
    expect(
      planMeetingPayload(
        { date: "2026-09-08", time: "08:00" },
        "",
        false,
        now,
        45,
      ),
    ).toBeNull();
  });
});
