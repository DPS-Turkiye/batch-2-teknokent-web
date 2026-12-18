import { describe, expect, it } from "vitest";

import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  InstantBookingRefusal,
  type MentorAvailabilitySlot,
} from "@/interfaces/mentor";
import { ClientApiError } from "@/lib/client/api";
import {
  INSTANT_BOOKING_NOTE_MAX,
  InstantBookingIssue,
  instantBookingIssue,
  instantBookingPayload,
  instantBookingRefusal,
  instantBookingTopic,
  isInstantBookable,
  upcomingInstantBooking,
  type InstantBookingDraft,
} from "@/lib/instant-booking";

const NOW = new Date("2026-12-16T07:00:00Z");
const MENTOR = "mentor-1";

function slot(startsAt: string, booked = false): MentorAvailabilitySlot {
  return { id: startsAt, startsAt, durationMinutes: 45, booked };
}

function meeting(overrides: Partial<MeetingItem>): MeetingItem {
  return {
    id: "meeting",
    organizationId: "org-1",
    mentorId: MENTOR,
    scheduledAt: "2026-12-18T07:00:00Z",
    durationMinutes: 45,
    status: MeetingStatus.Scheduled,
    instantBooking: true,
    ...overrides,
  };
}

const draft: InstantBookingDraft = {
  topicId: "product",
  otherSummary: "",
  note: "  Sunuma bakar mısınız?  ",
};

describe("isInstantBookable", () => {
  it("takes a free time at least a day ahead, and nothing sooner", () => {
    expect(isInstantBookable(slot("2026-12-17T07:00:00Z"), NOW)).toBe(true);
    expect(isInstantBookable(slot("2026-12-17T06:59:00Z"), NOW)).toBe(false);
    expect(isInstantBookable(slot("2026-12-20T07:00:00Z", true), NOW)).toBe(
      false,
    );
  });
});

describe("upcomingInstantBooking", () => {
  it("finds the startup's soonest booking with the mentor that has not started", () => {
    const later = meeting({ id: "later", scheduledAt: "2026-12-22T07:00:00Z" });
    const sooner = meeting({ id: "sooner" });

    expect(upcomingInstantBooking([later, sooner], MENTOR, NOW)?.id).toBe(
      "sooner",
    );
  });

  it("ignores a cancelled or past booking, another mentor's and an ordinary meeting", () => {
    const meetings = [
      meeting({ status: MeetingStatus.Cancelled }),
      meeting({ scheduledAt: "2026-12-16T06:00:00Z" }),
      meeting({ mentorId: "mentor-2" }),
      meeting({ instantBooking: false }),
    ];

    expect(upcomingInstantBooking(meetings, MENTOR, NOW)).toBeNull();
  });
});

describe("instant booking draft", () => {
  it("names a listed topic as the request form does and trims the note", () => {
    expect(instantBookingTopic(draft)).toBe("Ürün ve ürün yönetimi");
    expect(instantBookingPayload("slot-1", draft)).toEqual({
      slotId: "slot-1",
      topic: "Ürün ve ürün yönetimi",
      note: "Sunuma bakar mısınız?",
    });
  });

  it("uses the startup's own words for another topic, which may not be blank", () => {
    const other: InstantBookingDraft = { ...draft, topicId: "other" };

    expect(instantBookingIssue({ ...other, otherSummary: "  " })).toBe(
      InstantBookingIssue.Topic,
    );
    expect(
      instantBookingPayload("slot-1", { ...other, otherSummary: " Vergi " }),
    ).toMatchObject({ topic: "Vergi" });
    expect(
      instantBookingIssue({ ...other, otherSummary: "a".repeat(256) }),
    ).toBe(InstantBookingIssue.Topic);
  });

  it("needs a note of at most 500 characters", () => {
    expect(instantBookingIssue({ ...draft, note: "   " })).toBe(
      InstantBookingIssue.Note,
    );
    expect(
      instantBookingIssue({
        ...draft,
        note: "a".repeat(INSTANT_BOOKING_NOTE_MAX + 1),
      }),
    ).toBe(InstantBookingIssue.NoteTooLong);
    expect(
      instantBookingIssue({
        ...draft,
        note: "a".repeat(INSTANT_BOOKING_NOTE_MAX),
      }),
    ).toBeNull();
    expect(instantBookingPayload("slot-1", { ...draft, note: "" })).toBeNull();
  });

  it("names the booking rule the backend refused on, and nothing else", () => {
    expect(
      instantBookingRefusal(
        new ClientApiError("Kapalı", 409, "INSTANT_BOOKING_OFF"),
      ),
    ).toBe(InstantBookingRefusal.Off);
    expect(
      instantBookingRefusal(
        new ClientApiError("Erken", 400, "INSTANT_BOOKING_TOO_SOON"),
      ),
    ).toBe(InstantBookingRefusal.TooSoon);
    expect(
      instantBookingRefusal(
        new ClientApiError("Dolu", 409, "MENTOR_REQUESTS_FULL"),
      ),
    ).toBeNull();
    expect(instantBookingRefusal(new Error("down"))).toBeNull();
  });
});
