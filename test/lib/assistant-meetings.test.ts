import { describe, expect, it } from "vitest";

import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  assistantLinkBoxValue,
  assistantStatusFor,
  currentAssistantMeetingId,
  isAssistantCalendarMeeting,
  isForeignMeetingLink,
  matchCalendarMeetingId,
  toAssistantMeeting,
  withAssistantOverlay,
} from "@/lib/assistant-meetings";
import { parseMeetingUrl } from "@/lib/meeting-url";
import { MeetingStatus as AssistantStatus } from "@/types/assistant";

function meeting(overrides: Partial<MeetingItem> = {}): MeetingItem {
  return {
    id: "meeting-1",
    organizationId: "org-1",
    organizationName: "NovaMed",
    mentorName: "Leyla Aksoy",
    scheduledAt: "2026-09-02T12:00:00.000Z",
    durationMinutes: 60,
    agenda: "Ürün roadmap",
    meetLink: "https://meet.google.com/aaa-bbbb-ccc",
    transcribeRequested: true,
    status: MeetingStatus.Scheduled,
    ...overrides,
  };
}

const texts = { meetingFallback: "Mentorluk görüşmesi", locale: "tr" };

describe("parseMeetingUrl", () => {
  it("parses a Google Meet link", () => {
    expect(parseMeetingUrl("https://meet.google.com/aaa-bbbb-ccc")).toEqual({
      platform: "google_meet",
      nativeMeetingId: "aaa-bbbb-ccc",
    });
  });

  it("rejects an unsupported link", () => {
    expect(parseMeetingUrl("https://zoom.us/j/1")).toBeNull();
  });
});

describe("currentAssistantMeetingId", () => {
  const at = (iso: string) => Date.parse(iso);

  it("opens on the meeting made a minute ago for tonight, not an old one still marked scheduled", () => {
    // 9 Dec: at 17:50 the page showed the 5 Dec meeting first, and the bot went to its link.
    const old = meeting({ id: "old", scheduledAt: "2026-12-05T14:00:00.000Z" });
    const tonight = meeting({
      id: "tonight",
      scheduledAt: "2026-12-09T15:00:00.000Z",
      meetLink: "https://meet.google.com/wko-oinp-nku",
    });

    expect(
      currentAssistantMeetingId([old, tonight], at("2026-12-09T14:50:00Z")),
    ).toBe("tonight");
  });

  it("prefers the meeting on now, from when its bot may join, over the next one", () => {
    const now = meeting({ id: "now", scheduledAt: "2026-12-09T15:03:00.000Z" });
    const later = meeting({
      id: "later",
      scheduledAt: "2026-12-09T17:00:00.000Z",
    });

    expect(
      currentAssistantMeetingId([later, now], at("2026-12-09T15:00:00Z")),
    ).toBe("now");
  });

  it("falls back to the most recent meeting, and skips cancelled or unusable ones", () => {
    const older = meeting({
      id: "older",
      scheduledAt: "2026-12-01T10:00:00.000Z",
    });
    const recent = meeting({
      id: "recent",
      scheduledAt: "2026-12-08T10:00:00.000Z",
    });
    const cancelled = meeting({
      id: "cancelled",
      scheduledAt: "2026-12-10T10:00:00.000Z",
      status: MeetingStatus.Cancelled,
    });
    const undated = meeting({ id: "undated", scheduledAt: "not a date" });

    expect(
      currentAssistantMeetingId(
        [older, recent, cancelled, undated],
        at("2026-12-09T15:00:00Z"),
      ),
    ).toBe("recent");
    expect(
      currentAssistantMeetingId([], at("2026-12-09T15:00:00Z")),
    ).toBeUndefined();
  });
});

describe("assistant calendar meetings", () => {
  it("keeps meetings that have a link or a requested transcript", () => {
    expect(isAssistantCalendarMeeting(meeting())).toBe(true);
    expect(
      isAssistantCalendarMeeting(
        meeting({ meetLink: "", transcribeRequested: false }),
      ),
    ).toBe(false);
  });

  it("marks a past meeting as completed so its transcript can stay in the list", () => {
    const now = Date.parse("2026-09-02T14:00:00.000Z");
    expect(assistantStatusFor(meeting(), now)).toBe(AssistantStatus.Completed);
    expect(toAssistantMeeting(meeting(), texts, now)).toMatchObject({
      id: "meeting-1",
      title: "Ürün roadmap",
      nativeMeetingId: "aaa-bbbb-ccc",
      status: AssistantStatus.Completed,
    });
  });

  it("shows what the user typed in the link box, even an empty box, over the prefill", () => {
    const prefill = "https://meet.google.com/aaa-bbbb-ccc";
    expect(assistantLinkBoxValue(null, prefill)).toBe(prefill);
    expect(assistantLinkBoxValue("", prefill)).toBe("");
    expect(
      assistantLinkBoxValue("https://meet.google.com/zzz-zzzz-zzz", prefill),
    ).toBe("https://meet.google.com/zzz-zzzz-zzz");
  });

  it("flags a complete Meet link that is none of the calendar meetings", () => {
    expect(
      isForeignMeetingLink([meeting()], "https://meet.google.com/zzz-zzzz-zzz"),
    ).toBe(true);
    expect(isForeignMeetingLink([meeting()], "zzz-zzzz-zzz")).toBe(true);
  });

  it("does not flag the user's own meeting, an untouched box or a half-typed link", () => {
    expect(
      isForeignMeetingLink([meeting()], "https://meet.google.com/aaa-bbbb-ccc"),
    ).toBe(false);
    expect(isForeignMeetingLink([meeting()], null)).toBe(false);
    expect(isForeignMeetingLink([meeting()], "")).toBe(false);
    expect(
      isForeignMeetingLink([meeting()], "https://meet.google.com/zzz-zz"),
    ).toBe(false);
  });

  it("matches a pasted Meet URL to the calendar row", () => {
    expect(
      matchCalendarMeetingId(
        [meeting()],
        "https://meet.google.com/aaa-bbbb-ccc",
      ),
    ).toBe("meeting-1");
  });

  it("keeps a ended meeting completed even if the bot overlay is still joining", () => {
    const now = Date.parse("2026-09-02T14:00:00.000Z");
    const mapped = toAssistantMeeting(meeting(), texts, now);
    expect(
      withAssistantOverlay(mapped, { status: AssistantStatus.Joining }).status,
    ).toBe(AssistantStatus.Completed);
  });
});
