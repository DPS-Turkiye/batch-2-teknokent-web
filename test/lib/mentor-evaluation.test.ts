import { describe, expect, it } from "vitest";

import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  answeredQuestionCount,
  evaluationMeetingMeta,
  evaluationPayload,
  isEvaluationComplete,
  isRecordingToFinish,
  mentorMeetingEvaluationHref,
  type MentorEvaluationAnswers,
} from "@/lib/mentor-evaluation";
import { OutcomeClarity } from "@/types/mentor-evaluation";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";

const empty: MentorEvaluationAnswers = {
  preparedness: null,
  qualities: [],
  clarity: null,
  note: "",
};

describe("mentor evaluation answers", () => {
  it("counts a question as answered once it has a value", () => {
    expect(answeredQuestionCount(empty)).toBe(0);
    expect(
      answeredQuestionCount({
        ...empty,
        preparedness: 4,
        qualities: ["Odaklı"],
      }),
    ).toBe(2);
    expect(isEvaluationComplete({ ...empty, preparedness: 4 })).toBe(false);
    expect(
      isEvaluationComplete({
        preparedness: 4,
        qualities: ["Odaklı"],
        clarity: OutcomeClarity.No,
        note: "",
      }),
    ).toBe(true);
  });

  it("sends preparedness and clarity as ratings, the chips and then the note as benefits", () => {
    expect(
      evaluationPayload({
        preparedness: 4,
        qualities: ["Hazırlıklı", "Net sorular sordu"],
        clarity: OutcomeClarity.Partly,
        note: "  Fiyatlandırmayı netleştirelim.  ",
      }),
    ).toEqual({
      ratings: [4, 3],
      benefits: [
        "Hazırlıklı",
        "Net sorular sordu",
        "Fiyatlandırmayı netleştirelim.",
      ],
    });
  });

  it("maps Evet and Hayır to the ends of the scale and leaves out an empty note", () => {
    expect(
      evaluationPayload({
        preparedness: 2,
        qualities: ["Saygılı"],
        clarity: OutcomeClarity.Yes,
        note: "   ",
      }),
    ).toEqual({ ratings: [2, 5], benefits: ["Saygılı"] });
    expect(
      evaluationPayload({
        ...empty,
        preparedness: 1,
        clarity: OutcomeClarity.No,
      }).ratings,
    ).toEqual([1, 1]);
  });
});

describe("evaluationMeetingMeta", () => {
  const meeting: MeetingItem = {
    id: "m1",
    organizationId: "org-1",
    organizationName: "Döngü",
    mentorshipRequestId: "r1",
    scheduledAt: "2026-09-05T11:00:00Z",
    durationMinutes: 45,
    agenda: "UX Flow Review",
    status: MeetingStatus.Completed,
  };

  it("names the startup, the mentee, the meeting and when it was", () => {
    const meta = evaluationMeetingMeta(
      meeting,
      menteeRequestFixture({ requesterName: "Gülse Buran" }),
      { minutes: (count) => `${count} dk`, locale: "tr" },
    );

    expect(meta).toMatch(
      /^Döngü · Gülse · UX Flow Review · 5 Eylül · \d{2}:\d{2} · 45 dk$/,
    );
  });

  it("falls back to the request's topic and skips what is unknown", () => {
    const {
      agenda: _agenda,
      organizationName: _organizationName,
      ...untitled
    } = meeting;
    const meta = evaluationMeetingMeta(
      untitled,
      menteeRequestFixture({
        organizationName: "Döngü",
        supportArea: "Fiyatlandırma",
      }),
      { minutes: (count) => `${count} dk`, locale: "tr" },
    );

    expect(meta.startsWith("Döngü · Fiyatlandırma · 5 Eylül")).toBe(true);
  });
});

describe("mentorMeetingEvaluationHref", () => {
  it("points at the mentor's evaluation page for the meeting", () => {
    expect(mentorMeetingEvaluationHref("m 1")).toBe(
      "/mentor-dashboard/meetings/m%201/evaluation",
    );
  });
});

describe("isRecordingToFinish", () => {
  const now = new Date("2026-12-09T07:40:00Z");
  const recorded: MeetingItem = {
    id: "m1",
    organizationId: "org-1",
    scheduledAt: "2026-12-09T07:00:00Z",
    durationMinutes: 45,
    status: MeetingStatus.Scheduled,
    transcribeRequested: true,
    botDispatchedAt: "2026-12-09T06:58:00Z",
  };

  it("ends a started meeting whose bot is still in the room", () => {
    expect(isRecordingToFinish(recorded, now)).toBe(true);
  });

  it("ends it from the minute the meeting starts", () => {
    expect(
      isRecordingToFinish(
        { ...recorded, scheduledAt: "2026-12-09T07:40:00Z" },
        now,
      ),
    ).toBe(true);
  });

  it.each<[string, Partial<MeetingItem>]>([
    ["no bot was sent", { botDispatchedAt: null }],
    ["it is not recorded", { transcribeRequested: false }],
    ["it is already closed", { status: MeetingStatus.Completed }],
    ["it was cancelled", { status: MeetingStatus.Cancelled }],
    ["it has not started", { scheduledAt: "2026-12-09T07:41:00Z" }],
  ])("leaves the meeting alone when %s", (_case, change) => {
    expect(isRecordingToFinish({ ...recorded, ...change }, now)).toBe(false);
  });
});
