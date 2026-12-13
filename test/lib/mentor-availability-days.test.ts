import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { MentorAvailabilitySlot } from "@/interfaces/mentor";
import {
  assignPreferredSlot,
  availabilityColumns,
  chosenSlotDecisionMessage,
  counterProposalMessage,
  decisionSlotOptions,
  formatPreferredSlot,
  hasPreferredSlots,
  hasProposedSlots,
  isBookableSlot,
  isClockTime,
  isTooSoonSlot,
  isValidPreferredSlot,
  parsePreferredSlotsFromMessage,
  parseProposedSlotsFromMessage,
  preferredSlotRangeLabel,
  PreferredSlotsIssue,
  preferredSlotsIssue,
  preferredSlotsMessageLines,
  proposedSlotsIssue,
  proposedSlotsMessageLines,
  requestOutcomeFromMessage,
  slotDayLabel,
  slotFromStartsAt,
  slotsOutsideAvailability,
  slotTimeLabel,
  timeFromStartsAt,
  upcomingPreferenceDays,
} from "@/lib/mentor-availability-days";
import { freezeDate } from "@test/test-utils";

function slot(
  id: string,
  startsAt: string,
  booked = false,
): MentorAvailabilitySlot {
  return { id, startsAt, durationMinutes: 45, booked };
}

describe("availabilityColumns", () => {
  it("groups free slots into upcoming day columns", () => {
    const now = new Date("2026-09-08T08:00:00");
    const columns = availabilityColumns(
      [
        slot("a", "2026-09-08T10:00:00"),
        slot("b", "2026-09-08T14:00:00"),
        slot("c", "2026-09-09T11:30:00"),
        slot("booked", "2026-09-08T16:00:00", true),
      ],
      now,
    );

    expect(columns).toHaveLength(2);
    expect(columns[0]?.label).toBe(slotDayLabel("2026-09-08T10:00:00"));
    expect(columns[0]?.slots.map((item) => item.id)).toEqual(["a", "b"]);
    expect(columns[1]?.slots.map((item) => item.id)).toEqual(["c"]);
  });

  it("skips days without free hours", () => {
    const now = new Date("2026-09-08T08:00:00");
    const columns = availabilityColumns(
      [slot("later", "2026-09-10T09:30:00")],
      now,
    );
    expect(columns).toHaveLength(1);
    expect(columns[0]?.slots[0]?.id).toBe("later");
  });
});

describe("preferred day and time slots", () => {
  beforeEach(() => {
    freezeDate("2026-09-08T05:00:00");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("needs a new time to be at least four hours away", () => {
    expect(isBookableSlot({ date: "2026-09-08", time: "09:00" })).toBe(true);
    expect(isBookableSlot({ date: "2026-09-08", time: "08:30" })).toBe(false);
    expect(
      hasProposedSlots([
        { date: "2026-09-10", time: "10:00" },
        { date: "2026-09-08", time: "07:00" },
      ]),
    ).toBe(false);
    expect(isValidPreferredSlot({ date: "2026-09-08", time: "07:00" })).toBe(
      true,
    );
  });

  it("accepts every minute of the day, as the backend does", () => {
    expect(isClockTime("10:00")).toBe(true);
    expect(isClockTime("09:45")).toBe(true);
    expect(isClockTime("10:20")).toBe(true);
    expect(isClockTime("")).toBe(false);
    expect(isClockTime("24:00")).toBe(false);
    expect(isClockTime("10:60")).toBe(false);
    expect(isClockTime("10:00:30")).toBe(false);
  });

  it("requires a date and a time", () => {
    expect(isValidPreferredSlot({ date: "2026-09-10", time: "13:00" })).toBe(
      true,
    );
    expect(isValidPreferredSlot({ date: "", time: "13:00" })).toBe(false);
    expect(isValidPreferredSlot({ date: "2026-09-10", time: "" })).toBe(false);
    expect(isValidPreferredSlot({ date: "2026-09-10", time: "13:15" })).toBe(
      true,
    );
  });

  it("accepts one to three distinct day-and-time preferences", () => {
    expect(
      hasPreferredSlots([
        { date: "2026-09-10", time: "10:00" },
        { date: "", time: "" },
        { date: "", time: "" },
      ]),
    ).toBe(true);
    expect(
      hasPreferredSlots([
        { date: "2026-09-10", time: "10:00" },
        { date: "2026-09-10", time: "10:30" },
        { date: "", time: "" },
      ]),
    ).toBe(true);
    expect(
      hasPreferredSlots([
        { date: "2026-09-10", time: "10:00" },
        { date: "2026-09-10", time: "10:30" },
        { date: "2026-09-11", time: "14:00" },
      ]),
    ).toBe(true);
    expect(
      hasPreferredSlots([
        { date: "2026-09-10", time: "10:00" },
        { date: "2026-09-10", time: "10:15" },
        { date: "2026-09-11", time: "14:00" },
      ]),
    ).toBe(true);
    expect(
      hasPreferredSlots([
        { date: "2026-09-10", time: "10:00" },
        { date: "2026-09-10", time: "10:00" },
        { date: "2026-09-11", time: "14:00" },
      ]),
    ).toBe(false);
    expect(
      hasPreferredSlots([
        { date: "", time: "" },
        { date: "", time: "" },
        { date: "", time: "" },
      ]),
    ).toBe(false);
  });

  it("names why the preferred times cannot be sent yet", () => {
    const empty = { date: "", time: "" };
    expect(preferredSlotsIssue([empty, empty, empty])).toBe(
      PreferredSlotsIssue.Missing,
    );
    expect(
      preferredSlotsIssue([{ date: "2026-09-10", time: "" }, empty, empty]),
    ).toBe(PreferredSlotsIssue.Incomplete);
    expect(
      preferredSlotsIssue([
        { date: "2026-09-10", time: "10:15" },
        empty,
        empty,
      ]),
    ).toBeNull();
    expect(
      preferredSlotsIssue([
        { date: "2026-09-10", time: "10:00" },
        { date: "", time: "11:00" },
        empty,
      ]),
    ).toBe(PreferredSlotsIssue.Incomplete);
    expect(
      preferredSlotsIssue([
        { date: "2026-09-10", time: "10:00" },
        { date: "2026-09-08", time: "07:00" },
        empty,
      ]),
    ).toBe(PreferredSlotsIssue.TooSoon);
    expect(
      preferredSlotsIssue([
        { date: "2026-09-10", time: "10:00" },
        { date: "2026-09-10", time: "10:00" },
        empty,
      ]),
    ).toBe(PreferredSlotsIssue.Duplicate);
    expect(
      preferredSlotsIssue([
        { date: "2026-09-10", time: "10:00" },
        empty,
        empty,
      ]),
    ).toBeNull();
  });

  it("marks only a complete time that starts within the booking lead as too soon", () => {
    expect(isTooSoonSlot({ date: "2026-09-08", time: "08:30" })).toBe(true);
    expect(isTooSoonSlot({ date: "2026-09-08", time: "09:00" })).toBe(false);
    expect(isTooSoonSlot({ date: "2026-09-08", time: "" })).toBe(false);
    expect(isTooSoonSlot({ date: "2026-09-08", time: "07:15" })).toBe(true);
    expect(isTooSoonSlot({ date: "2026-09-08", time: "09:15" })).toBe(false);
  });

  it("names why the mentor's proposed times cannot be sent yet", () => {
    const empty = { date: "", time: "" };
    expect(proposedSlotsIssue([empty])).toBe(PreferredSlotsIssue.Missing);
    expect(proposedSlotsIssue([{ date: "2026-09-10", time: "" }])).toBe(
      PreferredSlotsIssue.Incomplete,
    );
    expect(
      proposedSlotsIssue([
        { date: "2026-09-10", time: "10:00" },
        { date: "2026-09-08", time: "08:00" },
      ]),
    ).toBe(PreferredSlotsIssue.TooSoon);
    expect(
      proposedSlotsIssue([
        { date: "2026-09-10", time: "10:00" },
        { date: "2026-09-10", time: "10:00" },
      ]),
    ).toBe(PreferredSlotsIssue.Duplicate);
    expect(
      proposedSlotsIssue([{ date: "2026-09-10", time: "10:00" }, empty]),
    ).toBeNull();
  });

  it("lets the mentor propose more times than a mentee may prefer", () => {
    const four = ["10:00", "11:00", "12:00", "13:00"].map((time) => ({
      date: "2026-09-10",
      time,
    }));

    expect(preferredSlotsIssue(four)).toBe(PreferredSlotsIssue.Duplicate);
    expect(proposedSlotsIssue(four)).toBeNull();
  });

  it("fills empty preferred slots and toggles an existing day and time", () => {
    const first = { date: "2026-09-10", time: "10:00" };
    const second = { date: "2026-09-10", time: "11:00" };
    const third = { date: "2026-09-11", time: "14:00" };
    const empty = { date: "", time: "" };
    expect(assignPreferredSlot([empty, empty, empty], first)).toEqual([
      first,
      empty,
      empty,
    ]);
    expect(assignPreferredSlot([first, second, empty], third)).toEqual([
      first,
      second,
      third,
    ]);
    expect(assignPreferredSlot([first, second, third], first)).toEqual([
      empty,
      second,
      third,
    ]);
    expect(
      assignPreferredSlot([first, second, third], {
        date: "2026-09-12",
        time: "16:00",
      }),
    ).toEqual([first, second, { date: "2026-09-12", time: "16:00" }]);
  });

  it("formats a preference as weekday and time", () => {
    expect(formatPreferredSlot({ date: "2026-09-10", time: "13:00" })).toBe(
      "10 Eylül Perşembe · 13:00",
    );
  });

  it("lists upcoming days with weekday labels", () => {
    const days = upcomingPreferenceDays(new Date("2026-09-10T08:00:00"), 2);
    expect(days[0]).toEqual({ value: "2026-09-10", label: "10 Perşembe" });
    expect(days[1]?.label).toBe("11 Cuma");
  });

  it("reads local date and HH:mm from a slot start", () => {
    const at = new Date("2026-09-08T10:30:00");
    expect(slotFromStartsAt(at.toISOString())).toEqual({
      date: `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(
        at.getDate(),
      ).padStart(2, "0")}`,
      time: timeFromStartsAt(at.toISOString()),
    });
  });

  it("leaves the machine-written chosen time out of the text, but not a time someone typed", () => {
    expect(
      requestOutcomeFromMessage(
        chosenSlotDecisionMessage({ date: "2026-11-24", time: "10:00" }),
      ),
    ).toBe("");
    expect(requestOutcomeFromMessage("Görüşme saati: öğleden sonra")).toBe(
      "Görüşme saati: öğleden sonra",
    );
  });

  it("round-trips preferred slots through the request message", () => {
    const slots = [
      { date: "2026-09-10", time: "13:00" },
      { date: "2026-09-11", time: "10:30" },
      { date: "2026-09-12", time: "14:00" },
    ];
    const message = [
      "MVP önceliklerini netleştirmek istiyoruz.",
      ...preferredSlotsMessageLines(slots),
    ].join("\n");

    expect(requestOutcomeFromMessage(message)).toBe(
      "MVP önceliklerini netleştirmek istiyoruz.",
    );
    expect(parsePreferredSlotsFromMessage(message)).toEqual([
      {
        date: "2026-09-10",
        time: "13:00",
        label: "10 Eylül Perşembe · 13:00",
      },
      { date: "2026-09-11", time: "10:30", label: "11 Eylül Cuma · 10:30" },
      {
        date: "2026-09-12",
        time: "14:00",
        label: "12 Eylül Cumartesi · 14:00",
      },
    ]);
  });

  it("declines the mentee's times politely when the mentor proposes others", () => {
    const slots = [{ date: "2026-09-12", time: "15:00" }];

    expect(
      counterProposalMessage("preferredSlots:2026-09-10T13:00", slots),
    ).toBe(
      [
        "Önerdiğiniz saatlerde maalesef uygun değilim. Sizin için de uygunsa aşağıdaki saatlerden birinde görüşebiliriz.",
        ...proposedSlotsMessageLines(slots),
      ].join("\n"),
    );
  });

  it("doesn't mention the mentee's times when the request has none", () => {
    const slots = [{ date: "2026-09-12", time: "15:00" }];

    expect(counterProposalMessage("Merhaba", slots)).toBe(
      [
        "Görüşme için aşağıdaki saatleri öneriyorum. Sizin için uygun olan birinde görüşebiliriz.",
        ...proposedSlotsMessageLines(slots),
      ].join("\n"),
    );
  });

  it("round-trips mentor proposed slots through the mentor message", () => {
    const slots = [
      { date: "2026-09-12", time: "15:00" },
      { date: "2026-09-13", time: "10:30" },
    ];
    const message = counterProposalMessage(null, slots);

    expect(hasProposedSlots(slots)).toBe(true);
    expect(parseProposedSlotsFromMessage(message)).toEqual([
      {
        date: "2026-09-12",
        time: "15:00",
        label: "12 Eylül Cumartesi · 15:00",
      },
      { date: "2026-09-13", time: "10:30", label: "13 Eylül Pazar · 10:30" },
    ]);
  });
});

describe("slotTimeLabel", () => {
  it("uses the 24-hour clock in English too", () => {
    const at = new Date(2026, 9, 13, 14, 15).toISOString();
    expect(slotTimeLabel(at, "en")).toBe("14:15");
    expect(slotTimeLabel(at, "tr")).toBe("14:15");
  });
});

describe("the mentor's time choice on accept", () => {
  const message = [
    "Tercih edilen saatler: 24 Kasım Salı · 10:00, 10 Kasım Salı · 09:00",
    "preferredSlots:2026-11-24T10:00,2026-11-10T09:00",
  ].join("\n");

  it("names the picked time in the accept message the backend books", () => {
    expect(
      chosenSlotDecisionMessage({ date: "2026-11-24", time: "10:00" }),
    ).toBe("Görüşme saati: 2026-11-24T10:00");
  });

  it("labels a slot with the meeting's length", () => {
    expect(
      preferredSlotRangeLabel({ date: "2026-11-24", time: "10:00" }, 45),
    ).toBe("24 Kas 10:00–10:45");
    expect(
      preferredSlotRangeLabel({ date: "2026-11-24", time: "10:00" }, 45, "en"),
    ).toBe("Nov 24 10:00 AM–10:45 AM");
    expect(preferredSlotRangeLabel({ date: "", time: "10:00" }, 45)).toBe("");
  });

  it("lists the mentee's times in order, a passed one not pickable", () => {
    expect(
      decisionSlotOptions(message, 45, new Date("2026-11-18T09:00:00")),
    ).toEqual([
      {
        key: "2026-11-24T10:00",
        slot: { date: "2026-11-24", time: "10:00" },
        label: "24 Kas 10:00–10:45",
        available: true,
      },
      {
        key: "2026-11-10T09:00",
        slot: { date: "2026-11-10", time: "09:00" },
        label: "10 Kas 09:00–09:45",
        available: false,
      },
    ]);
  });

  it("keeps a time written only as text visible but not pickable", () => {
    expect(
      decisionSlotOptions(
        "Tercih edilen saatler: 24 Kasım Salı · 10:00",
        45,
        new Date("2026-11-18T09:00:00"),
      ),
    ).toEqual([
      {
        key: "24 Kasım Salı · 10:00",
        slot: { date: "", time: "10:00" },
        label: "24 Kasım Salı · 10:00",
        available: false,
      },
    ]);
  });

  it("offers nothing for a request without preferred times", () => {
    expect(decisionSlotOptions(null, 45, new Date())).toEqual([]);
  });
});

describe("the free times of a mentor with 45-minute meetings", () => {
  it("reach the mentor's accept and the booked time unchanged", () => {
    const picked = [
      "2026-11-24T09:45:00",
      "2026-11-24T10:30:00",
      "2026-11-24T11:15:00",
    ].map(slotFromStartsAt);

    const options = decisionSlotOptions(
      preferredSlotsMessageLines(picked).join("\n"),
      45,
      new Date("2026-11-18T09:00:00"),
    );

    expect(
      options.map(({ label, available, slot: option }) => [
        label,
        available,
        chosenSlotDecisionMessage(option),
      ]),
    ).toEqual([
      ["24 Kas 09:45–10:30", true, "Görüşme saati: 2026-11-24T09:45"],
      ["24 Kas 10:30–11:15", true, "Görüşme saati: 2026-11-24T10:30"],
      ["24 Kas 11:15–12:00", true, "Görüşme saati: 2026-11-24T11:15"],
    ]);
  });
});

describe("decisionSlotOptions with a repeated time", () => {
  it("lists each time once", () => {
    expect(
      decisionSlotOptions(
        "preferredSlots:2026-11-24T10:00,2026-11-24T10:00",
        45,
        new Date("2026-11-18T09:00:00"),
      ).map((option) => option.key),
    ).toEqual(["2026-11-24T10:00"]);
  });
});

describe("slotsOutsideAvailability", () => {
  const wanted = { date: "2026-09-12", time: "15:00" };

  it("keeps times a free slot covers, also inside it, and lists the others", () => {
    const inside = { date: "2026-09-12", time: "15:30" };
    const after = { date: "2026-09-12", time: "16:00" };

    expect(
      slotsOutsideAvailability(
        [wanted, inside, after, { date: "", time: "" }],
        [slot("a", "2026-09-12T15:00:00")],
      ),
    ).toEqual([after]);
  });

  it("lists every time when all published slots are taken", () => {
    expect(
      slotsOutsideAvailability(
        [wanted],
        [slot("a", "2026-09-12T15:00:00", true)],
      ),
    ).toEqual([wanted]);
  });

  it("counts a booked slot as taken", () => {
    expect(
      slotsOutsideAvailability(
        [wanted],
        [
          slot("a", "2026-09-12T15:00:00", true),
          slot("b", "2026-09-13T15:00:00"),
        ],
      ),
    ).toEqual([wanted]);
  });

  it("says nothing while the mentor published no hours", () => {
    expect(slotsOutsideAvailability([wanted], [])).toEqual([]);
  });
});
