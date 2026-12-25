/** One step of a person's answer to the meeting assistant. Pending means asked and not answered yet. */
export enum RecordingConsentKind {
  Pending = "PENDING",
  Accepted = "ACCEPTED",
  Declined = "DECLINED",
  NotAttending = "NOT_ATTENDING",
  Withdrawn = "WITHDRAWN",
}

/** What the answers of everyone in the meeting add up to; the assistant joins only when all agreed. */
export enum RecordingConsentState {
  Waiting = "WAITING",
  Agreed = "AGREED",
  Refused = "REFUSED",
  Withdrawn = "WITHDRAWN",
}

/** A meeting in one of the caller's own lists: still open, or agreed to. */
export type RecordingConsentMeeting = {
  meetingId: string;
  startsAt: string;
  agenda: string | null;
  mentorName: string | null;
  organizationName: string;
  myAnswer: RecordingConsentKind;
};

export type RecordingConsentPerson = {
  userId: string;
  fullName: string;
  answer: RecordingConsentKind;
  guestsExpected: boolean;
  answeredAt: string | null;
};

export type RecordingConsent = {
  meetingId: string;
  /** False while the consent step is switched off on the backend. */
  required: boolean;
  textVersion: string;
  state: RecordingConsentState;
  guestsExpected: boolean;
  myAnswer: RecordingConsentKind | null;
  /** The caller said that someone without an account is coming. */
  myGuestsExpected: boolean;
  canAnswer: boolean;
  canWithdraw: boolean;
  /** Filled for the meeting's mentor only. */
  people: RecordingConsentPerson[];
};

export type RecordingConsentAnswer = {
  answer: RecordingConsentKind;
  guestsExpected: boolean;
  /** The "okudum" tick for the privacy notice; the backend stores no yes without it. */
  noticeRead: boolean;
};
