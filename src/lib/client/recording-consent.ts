import type {
  RecordingConsent,
  RecordingConsentAnswer,
  RecordingConsentMeeting,
} from "@/interfaces/recording-consent";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { RECORDING_CONSENT_TEXT_VERSION } from "@/lib/recording-consent";

function consentPath(meetingId: string) {
  return `/api/meetings/${encodeURIComponent(meetingId)}/recording-consent`;
}

/** Upcoming meetings the caller has not answered for, or said they are not coming to. */
export async function getOpenRecordingConsents() {
  return requireSuccess(
    await backendHttp.get<RecordingConsentMeeting[]>(
      "/api/recording-consents/open",
    ),
  );
}

/** Meetings the caller agreed to and can still withdraw from. */
export async function getGivenRecordingConsents() {
  return requireSuccess(
    await backendHttp.get<RecordingConsentMeeting[]>("/api/recording-consents"),
  );
}

export async function getRecordingConsent(meetingId: string) {
  return requireSuccess(
    await backendHttp.get<RecordingConsent>(consentPath(meetingId)),
  );
}

export async function answerRecordingConsent(
  meetingId: string,
  { answer, guestsExpected, noticeRead }: RecordingConsentAnswer,
) {
  return requireSuccess(
    await backendHttp.post<RecordingConsent>(consentPath(meetingId), {
      answer,
      textVersion: RECORDING_CONSENT_TEXT_VERSION,
      guestsExpected,
      noticeRead,
    }),
  );
}
