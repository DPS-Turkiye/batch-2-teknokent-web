import { describe, expect, it } from "vitest";

import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import { MEET_LINK_POLL_LIMIT_MS, MEET_LINK_POLL_MS } from "@/lib/const";
import {
  isMeetLinkPending,
  latestMeeting,
  meetLinkHref,
  nextMeetLinkPoll,
  normalizeMeetLink,
} from "@/lib/meet-link";
import { menteeMeetingFixture } from "@test/fixtures/mentee-home";

const NOW = new Date("2026-12-03T11:52:00Z");

/** Cordmaps' meeting as saved at 11:51, before the backend gave it a link. */
function meeting(overrides: Partial<MeetingItem> = {}): MeetingItem {
  return menteeMeetingFixture({
    mentorId: "mentor-1",
    scheduledAt: "2026-12-03T15:00:00Z",
    durationMinutes: 30,
    meetLink: null,
    ...overrides,
  });
}

describe("meet-link", () => {
  it("trims optional links and leaves them empty when skipped", () => {
    expect(normalizeMeetLink("  ")).toBe("");
    expect(normalizeMeetLink(" https://meet.google.com/abc ")).toBe(
      "https://meet.google.com/abc",
    );
  });

  it("adds https when a scheme is missing", () => {
    expect(meetLinkHref("meet.google.com/abc")).toBe(
      "https://meet.google.com/abc",
    );
  });
});

describe("isMeetLinkPending", () => {
  it("waits for the link of an upcoming mentor meeting saved without one", () => {
    expect(isMeetLinkPending(meeting(), NOW)).toBe(true);
    expect(isMeetLinkPending(meeting({ meetLink: "  " }), NOW)).toBe(true);
  });

  it("does not wait once the meeting has a link", () => {
    expect(
      isMeetLinkPending(
        meeting({ meetLink: "https://meet.google.com/abc-defg-hij" }),
        NOW,
      ),
    ).toBe(false);
  });

  it("does not wait for meetings the backend gives no link", () => {
    expect(isMeetLinkPending(meeting({ mentorId: null }), NOW)).toBe(false);
    expect(
      isMeetLinkPending(meeting({ status: MeetingStatus.Cancelled }), NOW),
    ).toBe(false);
    expect(
      isMeetLinkPending(meeting({ status: MeetingStatus.GoogleCalendar }), NOW),
    ).toBe(false);
    expect(
      isMeetLinkPending(meeting({ scheduledAt: "2026-12-03T11:00:00Z" }), NOW),
    ).toBe(false);
    expect(isMeetLinkPending(null, NOW)).toBe(false);
    expect(isMeetLinkPending(undefined, NOW)).toBe(false);
  });
});

describe("nextMeetLinkPoll", () => {
  const start = NOW.getTime();

  it("does not poll while no meeting waits for a link", () => {
    expect(nextMeetLinkPoll(undefined, null, start)).toEqual({
      wait: null,
      interval: false,
    });
    expect(
      nextMeetLinkPoll(
        [meeting({ meetLink: "https://meet.google.com/abc-defg-hij" })],
        { ids: ["m1"], since: start },
        start,
      ),
    ).toEqual({ wait: null, interval: false });
  });

  it("polls from the moment a meeting waits, then gives up after a few minutes", () => {
    const first = nextMeetLinkPoll([meeting()], null, start);
    expect(first).toEqual({
      wait: { ids: ["m1"], since: start },
      interval: MEET_LINK_POLL_MS,
    });

    const later = nextMeetLinkPoll(
      [meeting()],
      first.wait,
      start + MEET_LINK_POLL_LIMIT_MS - 1,
    );
    expect(later.interval).toBe(MEET_LINK_POLL_MS);
    expect(later.wait?.since).toBe(start);

    expect(
      nextMeetLinkPoll([meeting()], first.wait, start + MEET_LINK_POLL_LIMIT_MS)
        .interval,
    ).toBe(false);
  });

  it("starts a fresh window when another meeting starts waiting", () => {
    const stale = { ids: ["m1"], since: start - MEET_LINK_POLL_LIMIT_MS };
    const next = nextMeetLinkPoll(
      [meeting(), meeting({ id: "m2" })],
      stale,
      start,
    );

    expect(next).toEqual({
      wait: { ids: ["m1", "m2"], since: start },
      interval: MEET_LINK_POLL_MS,
    });
  });

  it("keeps the window when one of the waiting meetings gets its link", () => {
    const wait = { ids: ["m1", "m2"], since: start - 60_000 };
    const next = nextMeetLinkPoll(
      [
        meeting({ meetLink: "https://meet.google.com/abc-defg-hij" }),
        meeting({ id: "m2" }),
      ],
      wait,
      start,
    );

    expect(next.wait).toEqual({ ids: ["m2"], since: start - 60_000 });
  });
});

describe("latestMeeting", () => {
  it("returns the newest copy of the opened meeting", () => {
    const linked = meeting({
      meetLink: "https://meet.google.com/abc-defg-hij",
    });
    expect(latestMeeting(meeting(), [meeting({ id: "m2" }), linked])).toBe(
      linked,
    );
  });

  it("keeps the opened meeting when the list no longer has it", () => {
    const opened = meeting();
    expect(latestMeeting(opened, [])).toBe(opened);
  });
});
