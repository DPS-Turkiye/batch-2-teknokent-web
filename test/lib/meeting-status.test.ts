import { describe, expect, it } from "vitest";

import { MeetingStatus } from "@/interfaces/meeting";
import { didNotTakePlace, isHeldMeeting } from "@/lib/meeting-status";

describe("didNotTakePlace", () => {
  it.each([
    [{ status: MeetingStatus.Cancelled }, true],
    [
      { status: MeetingStatus.Completed, noShowAt: "2026-11-24T12:00:00Z" },
      true,
    ],
    [{ status: MeetingStatus.Completed, noShowAt: null }, false],
    [{ status: MeetingStatus.Scheduled }, false],
  ])("reads %o as %s", (meeting, expected) => {
    expect(didNotTakePlace(meeting)).toBe(expected);
  });
});

describe("isHeldMeeting", () => {
  const confirmed = "2026-11-25T08:48:00Z";

  it.each([
    [{ status: MeetingStatus.Completed }, true],
    [
      { status: MeetingStatus.Completed, noShowAt: "2026-11-25T09:00:00Z" },
      false,
    ],
    [{ status: MeetingStatus.Scheduled, heldConfirmedAt: confirmed }, true],
    [{ status: MeetingStatus.Scheduled, heldConfirmedAt: null }, false],
    [{ status: MeetingStatus.Cancelled, heldConfirmedAt: confirmed }, false],
    [
      {
        status: MeetingStatus.Scheduled,
        heldConfirmedAt: confirmed,
        noShowAt: "2026-11-25T09:00:00Z",
      },
      false,
    ],
  ])("reads %o as %s", (meeting, expected) => {
    expect(isHeldMeeting(meeting)).toBe(expected);
  });
});
