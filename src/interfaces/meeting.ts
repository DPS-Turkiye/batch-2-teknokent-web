export enum MeetingStatus {
  Cancelled = "CANCELLED",
  Completed = "COMPLETED",
  GoogleCalendar = "GOOGLE_CALENDAR",
  Scheduled = "SCHEDULED",
}

/** Why a meeting was cancelled; one is required when cancelling. */
export enum MeetingCancelCategory {
  ScheduleConflict = "SCHEDULE_CONFLICT",
  Illness = "ILLNESS",
  Emergency = "EMERGENCY",
  NoLongerNeeded = "NO_LONGER_NEEDED",
  Other = "OTHER",
}

/** What the cancel action sends: the category, and a note only when one was written. */
export type CancelMeetingPayload = {
  category: MeetingCancelCategory;
  note?: string;
};

/** One team of a mentor's session: one of their requests, or a startup, of a program of theirs when given. */
export type CreateMeetingRecipient = {
  mentorshipRequestId?: string;
  programId?: string | undefined;
  organizationId?: string;
};

/** A mentor's session with one or more teams, sent at once. */
export type CreateMeetingBatch = {
  scheduledAt: string;
  durationMinutes: number;
  agenda: string;
  transcribeRequested?: boolean;
  requestedDocuments?: string[];
  recipients: CreateMeetingRecipient[];
  /** Other mentors of the programs who get a copy; none unless the mentor picks them. */
  copyToMentorIds?: string[];
};

/** What cancelling a meeting would take off the calendars, for the caller who asks. */
export type MeetingRemoval = {
  meetingCount: number;
  teamCount: number;
  mentorCount: number;
};

/** Who a mentor's session would reach, before it is sent. */
export type MeetingPreview = {
  teamCount: number;
  callerBusy: boolean;
  /** The programs' other mentors, whom the mentor may choose to copy the session to. */
  otherMentors: { id: string; fullName: string; busy: boolean }[];
};

export type MeetingItem = {
  id: string;
  organizationId: string;
  organizationName?: string | null;
  mentorId?: string | null;
  mentorName?: string | null;
  mentorshipRequestId?: string | null;
  scheduledAt: string;
  durationMinutes: number;
  agenda?: string | null;
  notes?: string | null | undefined;
  outcomes?: string | null;
  /** Null when the backend has no link; undefined on a calendar import whose event has no link. */
  meetLink?: string | null | undefined;
  transcribeRequested?: boolean;
  botDispatchedAt?: string | null;
  /** Set once the mentor confirms the meeting was held; only these count in the program sessions report. */
  heldConfirmedAt?: string | null;
  /** Set once the mentor marks that the startup did not come; the meeting then counts nowhere. */
  noShowAt?: string | null;
  status: MeetingStatus;
  /** Set together when someone cancelled the meeting before it started; the meeting stays on record. */
  cancelledAt?: string | null;
  cancelledById?: string | null;
  /** Null on another mentor's copy of a session: who cancelled it and why is for that copy's people. */
  cancelledByName?: string | null;
  cancelCategory?: MeetingCancelCategory | null;
  cancelNote?: string | null;
  /** Cancelled less than 24 hours before the start. */
  cancelledLate?: boolean;
  /** A startup booked one of the mentor's open times outright, with `bookingNote` for the mentor. */
  instantBooking?: boolean;
  bookingNote?: string | null;
  /** Asked for face to face, so it gets no link. */
  inPerson?: boolean;
};
