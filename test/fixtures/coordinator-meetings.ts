import {
  MeetingCadence,
  MeetingListStatus,
  type CoordinatorMeetingDetail,
  type CoordinatorMeetingList,
  type CoordinatorMeetingRow,
} from "@/interfaces/coordinator-meetings";
import { MeetingFeedbackSide } from "@/interfaces/program-report";
import { MentorMeetingMode } from "@/types/mentor-request";

export function meetingRow(
  overrides: Partial<CoordinatorMeetingRow> = {},
): CoordinatorMeetingRow {
  return {
    id: "meeting-1",
    scheduledAt: "2026-11-10T07:00:00Z",
    durationMinutes: 45,
    programId: "program-1",
    programName: "Build 2026",
    mentorId: "mentor-1",
    mentorName: "Ayşe Demir",
    organizationId: "org-1",
    organizationName: "Nova Robotics",
    topic: "Finansal model",
    mode: MentorMeetingMode.Online,
    cadence: MeetingCadence.Single,
    status: MeetingListStatus.Held,
    ...overrides,
  };
}

export function meetingList(
  overrides: Partial<CoordinatorMeetingList> = {},
): CoordinatorMeetingList {
  return {
    from: "2026-10-08",
    to: "2026-12-07",
    meetings: {
      content: [meetingRow()],
      page: 0,
      size: 25,
      totalElements: 1,
      totalPages: 1,
    },
    programs: [
      { id: "program-1", name: "Build 2026" },
      { id: "program-2", name: "GC 2026" },
    ],
    mentors: [
      { id: "mentor-1", name: "Ayşe Demir" },
      { id: "mentor-2", name: "Onur Kaya" },
    ],
    statusCounts: [
      { status: MeetingListStatus.Held, count: 1 },
      { status: MeetingListStatus.Planned, count: 3 },
    ],
    ...overrides,
  };
}

export function meetingDetail(
  overrides: Partial<CoordinatorMeetingDetail> = {},
): CoordinatorMeetingDetail {
  return {
    meeting: meetingRow(),
    goal: "Yatırımcı sunumu hazır olsun",
    requesterName: "Zeynep Kaya",
    heldConfirmedAt: "2026-11-10T08:00:00Z",
    noShowAt: null,
    ratings: [
      {
        side: MeetingFeedbackSide.Mentee,
        scores: [5, 4, 4, 5],
        submittedAt: "2026-11-10T09:00:00Z",
      },
    ],
    ...overrides,
  };
}
