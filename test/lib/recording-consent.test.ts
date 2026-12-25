import { describe, expect, it } from "vitest";

import { RecordingConsentKind } from "@/interfaces/recording-consent";
import { openQuestionFor, questionToAsk } from "@/lib/recording-consent";
import { consentMeeting } from "@test/fixtures/recording-consent";

const first = consentMeeting({ meetingId: "a" });
const second = consentMeeting({
  meetingId: "b",
  startsAt: "2026-12-29T09:00:00Z",
});

describe("openQuestionFor", () => {
  it("finds the question of the meeting itself", () => {
    expect(
      openQuestionFor([first, second], {
        id: "b",
        scheduledAt: "2026-12-29T09:00:00Z",
      }),
    ).toBe(second);
  });

  it("finds it for another team's copy of the same session, however the time is written", () => {
    expect(
      openQuestionFor([first, second], {
        id: "copy-of-b",
        scheduledAt: "2026-12-29T12:00:00+03:00",
        mentorName: "Mentor Bir",
      }),
    ).toBe(second);
  });

  it("does not take another mentor's meeting at the same time for a copy", () => {
    expect(
      openQuestionFor([first, second], {
        id: "c",
        scheduledAt: "2026-12-29T09:00:00Z",
        mentorName: "Mentor İki",
      }),
    ).toBeNull();
  });

  it("finds nothing for a meeting without an open question", () => {
    expect(
      openQuestionFor([first], {
        id: "c",
        scheduledAt: "2026-12-30T09:00:00Z",
      }),
    ).toBeNull();
  });
});

describe("questionToAsk", () => {
  it("asks the first one that was not put off", () => {
    expect(questionToAsk([first, second], [])).toBe(first);
    expect(questionToAsk([first, second], ["a"])).toBe(second);
    expect(questionToAsk([first, second], ["a", "b"])).toBeNull();
  });

  it("keeps the question on screen when a sooner meeting turns up", () => {
    expect(questionToAsk([first, second], [], "b")).toBe(second);
    expect(questionToAsk([first, second], ["b"], "b")).toBe(first);
  });

  it("does not ask someone who said they are not coming", () => {
    expect(
      questionToAsk(
        [{ ...first, myAnswer: RecordingConsentKind.NotAttending }],
        [],
      ),
    ).toBeNull();
  });
});
