import {
  MeetingCadence,
  MeetingListStatus,
  type CoordinatorMeetingFilters,
  type MeetingStatusCount,
} from "@/interfaces/coordinator-meetings";
import { MentorMeetingMode } from "@/types/mentor-request";

/** The statuses in the order the filter offers them. */
export const MEETING_LIST_STATUSES = [
  MeetingListStatus.Planned,
  MeetingListStatus.Held,
  MeetingListStatus.Unconfirmed,
  MeetingListStatus.NoShow,
  MeetingListStatus.Cancelled,
] as const;

export const MEETING_LIST_PAGE_SIZE = 25;

export const EMPTY_MEETING_FILTERS: CoordinatorMeetingFilters = {
  from: null,
  to: null,
  programId: null,
  mentorId: null,
  status: null,
  page: 0,
};

/** The query string for the list: only the filters that are set, and the page with its fixed size. */
export function meetingListParams(filters: CoordinatorMeetingFilters) {
  const params: Record<string, string | number> = {
    page: filters.page,
    size: MEETING_LIST_PAGE_SIZE,
  };
  if (filters.from) params.from = filters.from;
  if (filters.to) params.to = filters.to;
  if (filters.programId) params.programId = filters.programId;
  if (filters.mentorId) params.mentorId = filters.mentorId;
  if (filters.status) params.status = filters.status;
  return params;
}

/** A range the backend accepts: both days given, the end not before the start. */
export function isValidMeetingRange(from: string, to: string) {
  return from !== "" && to !== "" && from <= to;
}

export type MeetingStatusTone = "blue" | "green" | "amber" | "red" | "neutral";

/** The chip colour of a status: held is good news, a miss is bad news, an open question is a warning. */
export function meetingStatusTone(
  status: MeetingListStatus,
): MeetingStatusTone {
  switch (status) {
    case MeetingListStatus.Planned:
      return "blue";
    case MeetingListStatus.Held:
      return "green";
    case MeetingListStatus.Unconfirmed:
      return "amber";
    case MeetingListStatus.NoShow:
      return "red";
    case MeetingListStatus.Cancelled:
      return "neutral";
  }
}

/** How many meetings of the range have this status; zero when the backend sent none. */
export function meetingStatusCount(
  counts: readonly MeetingStatusCount[],
  status: MeetingListStatus,
) {
  return counts.find((entry) => entry.status === status)?.count ?? 0;
}

export type MeetingTypeKey = "online" | "inPerson" | "single" | "regular";

/** Message keys for the type column: where it happens and how often; an unknown part is left out, not guessed. */
export function meetingTypeKeys(
  mode: MentorMeetingMode | null,
  cadence: MeetingCadence | null,
) {
  const keys: MeetingTypeKey[] = [];
  if (mode === MentorMeetingMode.Online) keys.push("online");
  if (mode === MentorMeetingMode.InPerson) keys.push("inPerson");
  if (cadence === MeetingCadence.Single) keys.push("single");
  if (cadence === MeetingCadence.Regular) keys.push("regular");
  return keys;
}
