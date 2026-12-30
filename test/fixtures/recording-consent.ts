import {
  RecordingConsentKind,
  RecordingConsentState,
  type RecordingConsent,
  type RecordingConsentMeeting,
} from "@/interfaces/recording-consent";

export function consentMeeting(
  overrides: Partial<RecordingConsentMeeting> = {},
): RecordingConsentMeeting {
  return {
    meetingId: "meeting-1",
    startsAt: "2026-12-28T09:00:00Z",
    agenda: "Yol haritası",
    mentorName: "Mentor Bir",
    organizationName: "Ada Robotik",
    myAnswer: RecordingConsentKind.Pending,
    ...overrides,
  };
}

export function recordingConsent(
  overrides: Partial<RecordingConsent> = {},
): RecordingConsent {
  return {
    meetingId: "meeting-1",
    required: true,
    textVersion: "placeholder-2026-12-25",
    state: RecordingConsentState.Waiting,
    guestsExpected: false,
    myAnswer: RecordingConsentKind.Pending,
    myGuestsExpected: false,
    canAnswer: true,
    canWithdraw: false,
    people: [],
    ...overrides,
  };
}
