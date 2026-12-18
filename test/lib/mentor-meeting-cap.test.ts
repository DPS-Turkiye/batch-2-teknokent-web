import { describe, expect, it } from "vitest";

import { MeetingCapPeriod } from "@/interfaces/mentor";
import {
  firstOpenDayLabel,
  meetingCapChanged,
  meetingCapDraft,
  meetingCapPayload,
  steppedMeetingCap,
} from "@/lib/mentor-meeting-cap";

describe("meetingCapDraft", () => {
  it("starts off, at two a week, for a mentor without a cap", () => {
    expect(meetingCapDraft({ limit: null, period: null })).toEqual({
      on: false,
      limit: "2",
      period: MeetingCapPeriod.Week,
    });
    expect(meetingCapDraft(null).on).toBe(false);
  });

  it("shows a saved cap", () => {
    expect(
      meetingCapDraft({ limit: 3, period: MeetingCapPeriod.Month }),
    ).toEqual({ on: true, limit: "3", period: MeetingCapPeriod.Month });
  });
});

describe("meetingCapPayload", () => {
  it("clears the cap when it is off, whatever is typed", () => {
    expect(
      meetingCapPayload({
        on: false,
        limit: "abc",
        period: MeetingCapPeriod.Month,
      }),
    ).toEqual({ limit: null, period: null });
  });

  it("sends a whole number within the bounds with its period", () => {
    expect(
      meetingCapPayload({
        on: true,
        limit: " 4 ",
        period: MeetingCapPeriod.Month,
      }),
    ).toEqual({ limit: 4, period: MeetingCapPeriod.Month });
  });

  it.each(["", "0", "51", "1.5", "iki", "2e1", "0x10", "+5", "5."])(
    "refuses %j as a count",
    (limit) => {
      expect(
        meetingCapPayload({ on: true, limit, period: MeetingCapPeriod.Week }),
      ).toBeNull();
    },
  );
});

describe("meetingCapChanged", () => {
  const saved = { limit: 2, period: MeetingCapPeriod.Week, used: 1 };

  it("is unchanged while the form matches what is saved", () => {
    expect(meetingCapChanged(meetingCapDraft(saved), saved)).toBe(false);
  });

  it("is changed by a new count, a new period or turning it off", () => {
    expect(
      meetingCapChanged(
        { on: true, limit: "3", period: MeetingCapPeriod.Week },
        saved,
      ),
    ).toBe(true);
    expect(
      meetingCapChanged(
        { on: true, limit: "2", period: MeetingCapPeriod.Month },
        saved,
      ),
    ).toBe(true);
    expect(
      meetingCapChanged(
        { on: false, limit: "2", period: MeetingCapPeriod.Week },
        saved,
      ),
    ).toBe(true);
  });

  it("counts turning a cap on for a mentor without one as a change", () => {
    expect(
      meetingCapChanged(
        { on: true, limit: "2", period: MeetingCapPeriod.Week },
        { limit: null, period: null, used: 0 },
      ),
    ).toBe(true);
  });
});

describe("steppedMeetingCap", () => {
  it("steps within the bounds", () => {
    expect(steppedMeetingCap("2", 1)).toBe("3");
    expect(steppedMeetingCap("1", -1)).toBe("1");
    expect(steppedMeetingCap("50", 1)).toBe("50");
  });

  it("steps from two when the field holds no number", () => {
    expect(steppedMeetingCap("", 1)).toBe("3");
  });
});

describe("firstOpenDayLabel", () => {
  it("writes the day the mentor can meet again", () => {
    expect(firstOpenDayLabel("2026-12-21", "tr")).toBe("21 Ara");
    expect(firstOpenDayLabel("2026-12-21", "en")).toBe("Dec 21");
  });

  it("gives nothing without a day or for one it cannot read", () => {
    expect(firstOpenDayLabel(null)).toBeNull();
    expect(firstOpenDayLabel("yakında")).toBeNull();
  });
});
