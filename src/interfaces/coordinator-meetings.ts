import type { PageResponse } from "@/interfaces/page-response";
import type { MeetingFeedbackSide } from "@/interfaces/program-report";
import type { MentorMeetingMode } from "@/types/mentor-request";

/** Where a meeting stands in the meetings list; mirrors the backend's MeetingListStatus. */
export enum MeetingListStatus {
  Planned = "PLANNED",
  Held = "HELD",
  Unconfirmed = "UNCONFIRMED",
  NoShow = "NO_SHOW",
  Cancelled = "CANCELLED",
}

/** A one-off meeting or part of an ongoing mentoring; mirrors the backend's MeetingCadence. */
export enum MeetingCadence {
  Single = "SINGLE",
  Regular = "REGULAR",
}

/** One meeting of the caller's programs. Mode and cadence are null when the meeting says neither. */
export type CoordinatorMeetingRow = {
  id: string;
  scheduledAt: string;
  durationMinutes: number;
  programId: string;
  programName: string;
  mentorId: string | null;
  mentorName: string | null;
  organizationId: string;
  organizationName: string;
  topic: string | null;
  mode: MentorMeetingMode | null;
  cadence: MeetingCadence | null;
  status: MeetingListStatus;
};

export type CoordinatorMeetingOption = { id: string; name: string };

export type MeetingStatusCount = { status: MeetingListStatus; count: number };

/** A page of meetings for a day range; mentors and counts cover the range before the mentor and status filters. */
export type CoordinatorMeetingList = {
  from: string;
  to: string;
  meetings: PageResponse<CoordinatorMeetingRow>;
  programs: CoordinatorMeetingOption[];
  mentors: CoordinatorMeetingOption[];
  statusCounts: MeetingStatusCount[];
};

/** The scores of one side's feedback, in the order of that side's questions. */
export type CoordinatorMeetingRating = {
  side: MeetingFeedbackSide;
  scores: number[];
  submittedAt: string;
};

/** What a coordinator or an admin may see of one meeting: no notes, transcripts, AI summaries or free text. */
export type CoordinatorMeetingDetail = {
  meeting: CoordinatorMeetingRow;
  goal: string | null;
  requesterName: string | null;
  heldConfirmedAt: string | null;
  noShowAt: string | null;
  ratings: CoordinatorMeetingRating[];
};

/** The list's filters; null leaves a filter out, and a null range is the backend's last and next 30 days. */
export type CoordinatorMeetingFilters = {
  from: string | null;
  to: string | null;
  programId: string | null;
  mentorId: string | null;
  status: MeetingListStatus | null;
  page: number;
};
