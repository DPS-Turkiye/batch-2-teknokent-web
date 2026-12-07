import { describe, expect, it } from "vitest";

import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import {
  endedMeetingsForRequest,
  formatRequestSentAt,
  hasMeetingStarted,
  isMeetingEnded,
  pickRequestMeeting,
} from "@/lib/mentorship-workspace";
import { MentorshipFormat } from "@/types/mentor-request";

const request: MentorshipRequest = {
  id: "req-1",
  requesterId: "requester-1",
  organizationId: "org-1",
  mentorId: "mentor-1",
  mentorName: "Nihan Öztürk",
  mentorshipFormat: MentorshipFormat.SingleMeeting,
  supportArea: "UX/UI",
  status: MentorshipRequestStatus.Accepted,
  mentorMessage: null,
  rejectionReason: null,
  createdAt: "2026-08-17T09:49:54.374504Z",
  messages: [],
  recommendationSnapshot: null,
};

const now = new Date("2026-09-10T12:00:00Z");

function meeting(id: string, overrides: Partial<MeetingItem>): MeetingItem {
  return {
    id,
    organizationId: "org-1",
    mentorId: "mentor-1",
    mentorshipRequestId: "req-1",
    scheduledAt: "2026-09-12T10:00:00Z",
    durationMinutes: 45,
    status: MeetingStatus.Scheduled,
    ...overrides,
  };
}

describe("pickRequestMeeting", () => {
  it("answers null for a request without meetings", () => {
    expect(pickRequestMeeting([], request, now)).toBeNull();
  });

  it("falls back to the earliest open meeting when none of them is upcoming", () => {
    const later = meeting("later", {
      scheduledAt: "2026-09-20T10:00:00Z",
      status: MeetingStatus.Completed,
    });
    const sooner = meeting("sooner", {
      scheduledAt: "2026-09-15T10:00:00Z",
      status: MeetingStatus.Completed,
    });

    expect(pickRequestMeeting([later, sooner], request, now)).toBe(sooner);
  });

  it("leaves a cancelled meeting out, so the request can be planned again", () => {
    const cancelled = meeting("cancelled", {
      scheduledAt: "2026-09-12T10:00:00Z",
      status: MeetingStatus.Cancelled,
    });
    const unlinkedCancelled = meeting("unlinked", {
      mentorshipRequestId: null,
      status: MeetingStatus.Cancelled,
    });

    expect(pickRequestMeeting([cancelled], request, now)).toBeNull();
    expect(pickRequestMeeting([unlinkedCancelled], request, now)).toBeNull();
  });

  it("picks the live meeting over a cancelled one of the same request", () => {
    const cancelled = meeting("cancelled", {
      scheduledAt: "2026-09-11T10:00:00Z",
      status: MeetingStatus.Cancelled,
    });
    const replanned = meeting("replanned", {
      scheduledAt: "2026-09-14T10:00:00Z",
    });

    expect(pickRequestMeeting([cancelled, replanned], request, now)).toBe(
      replanned,
    );
  });

  it("picks the most recent meeting once all of them have ended", () => {
    const first = meeting("first", {
      scheduledAt: "2026-09-01T10:00:00Z",
      status: MeetingStatus.Completed,
    });
    const last = meeting("last", { scheduledAt: "2026-09-08T10:00:00Z" });

    expect(pickRequestMeeting([first, last], request, now)).toBe(last);
  });
});

describe("endedMeetingsForRequest", () => {
  it("lists the ended meetings newest first and leaves open ones out", () => {
    const older = meeting("older", {
      scheduledAt: "2026-09-01T10:00:00Z",
      status: MeetingStatus.Completed,
    });
    const newer = meeting("newer", { scheduledAt: "2026-09-09T10:00:00Z" });
    const open = meeting("open", {});

    expect(
      endedMeetingsForRequest([older, open, newer], request, now).map(
        (item) => item.id,
      ),
    ).toEqual(["newer", "older"]);
  });
});

describe("isMeetingEnded", () => {
  it("does not count a meeting marked completed before its start as held", () => {
    const early = meeting("x", {
      scheduledAt: "2026-09-10T14:00:00Z",
      status: MeetingStatus.Completed,
    });

    expect(isMeetingEnded(early, now)).toBe(false);
    expect(isMeetingEnded(early, new Date("2026-09-10T14:00:00Z"))).toBe(true);
  });

  it("still counts a completed meeting whose start cannot be read as held", () => {
    expect(
      isMeetingEnded(
        meeting("x", { scheduledAt: "soon", status: MeetingStatus.Completed }),
        now,
      ),
    ).toBe(true);
  });

  it("never ends a meeting with an unreadable start time", () => {
    expect(isMeetingEnded(meeting("x", { scheduledAt: "soon" }), now)).toBe(
      false,
    );
  });

  it("counts a meeting without a length as an hour long", () => {
    const started = meeting("x", {
      scheduledAt: "2026-09-10T11:30:00Z",
      durationMinutes: 0,
    });

    expect(isMeetingEnded(started, now)).toBe(false);
    expect(isMeetingEnded(started, new Date("2026-09-10T12:31:00Z"))).toBe(
      true,
    );
  });
});

describe("hasMeetingStarted", () => {
  it("starts at the scheduled minute and never for an unreadable time", () => {
    const at = meeting("x", { scheduledAt: "2026-09-10T14:00:00Z" });

    expect(hasMeetingStarted(at, new Date("2026-09-10T13:59:59Z"))).toBe(false);
    expect(hasMeetingStarted(at, new Date("2026-09-10T14:00:00Z"))).toBe(true);
    expect(hasMeetingStarted(meeting("x", { scheduledAt: "soon" }), now)).toBe(
      false,
    );
  });
});

describe("formatRequestSentAt", () => {
  it("labels a request sent yesterday as yesterday with its time", () => {
    expect(
      formatRequestSentAt(
        "2026-09-09T07:42:00.000Z",
        new Date("2026-09-10T12:00:00.000Z"),
      ),
    ).toMatch(/^dün \d{2}:\d{2}$/);
  });

  it("names the day and month of an older request", () => {
    expect(
      formatRequestSentAt(
        "2026-09-01T07:42:00.000Z",
        new Date("2026-09-10T12:00:00.000Z"),
      ),
    ).toMatch(/^1 Eylül \d{2}:\d{2}$/);
  });

  it("writes English when asked", () => {
    expect(
      formatRequestSentAt(
        "2026-09-09T07:42:00.000Z",
        new Date("2026-09-10T12:00:00.000Z"),
        "en",
      ),
    ).toMatch(/^yesterday \d{1,2}:\d{2}/);
  });
});
