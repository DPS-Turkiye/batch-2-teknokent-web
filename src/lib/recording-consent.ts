import type { MeetingItem } from "@/interfaces/meeting";
import {
  RecordingConsentKind,
  type RecordingConsentMeeting,
} from "@/interfaces/recording-consent";

/**
 * The version of the consent text (`recordingConsent.text` messages) and of the privacy notice (`recordingNotice`);
 * every answer is stored with it. Change it when either text changes, and everyone is asked again. The backend asks nobody until its MEETING_CONSENT_TEXT_VERSION has the same value, and this one must
 * not go there: the text is a placeholder until the lawyer's final wording arrives.
 */
export const RECORDING_CONSENT_TEXT_VERSION = "placeholder-2026-12-25";

export const RECORDING_CONSENTS_PATH = "/settings/recording-consents";

/** A meeting as the consent dialog names it. */
export type ConsentSubject = Pick<
  RecordingConsentMeeting,
  "meetingId" | "startsAt" | "agenda" | "mentorName" | "organizationName"
> & {
  /** What the person said before about someone without an account; the question starts from it. */
  guestsExpected?: boolean;
};

export type JoinedMeeting = Pick<
  MeetingItem,
  "id" | "scheduledAt" | "mentorName"
>;

/**
 * The caller's open question for a meeting they are about to join. A session with several teams has a copy per team
 * and one question, so another copy is recognised by its start and its mentor.
 */
export function openQuestionFor(
  open: readonly RecordingConsentMeeting[],
  meeting: JoinedMeeting,
) {
  const start = Date.parse(meeting.scheduledAt);
  return (
    open.find((item) => item.meetingId === meeting.id) ??
    open.find(
      (item) =>
        Date.parse(item.startsAt) === start &&
        item.mentorName === (meeting.mentorName ?? null),
    ) ??
    null
  );
}

/**
 * The question the app asks by itself: the soonest one not answered and not put off on this visit. The one on screen
 * stays until then, so a sooner meeting that turns up does not take its place while someone is reading.
 */
export function questionToAsk(
  open: readonly RecordingConsentMeeting[],
  putOff: readonly string[],
  onScreen: string | null = null,
) {
  const unanswered = open.filter(
    (item) =>
      item.myAnswer === RecordingConsentKind.Pending &&
      !putOff.includes(item.meetingId),
  );
  return (
    unanswered.find((item) => item.meetingId === onScreen) ??
    unanswered[0] ??
    null
  );
}

export function consentSubject(
  meeting: MeetingItem,
  guestsExpected: boolean,
): ConsentSubject {
  return {
    meetingId: meeting.id,
    startsAt: meeting.scheduledAt,
    agenda: meeting.agenda ?? null,
    mentorName: meeting.mentorName ?? null,
    organizationName: meeting.organizationName ?? "",
    guestsExpected,
  };
}
