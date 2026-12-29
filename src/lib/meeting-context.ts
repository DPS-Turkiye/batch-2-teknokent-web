import type { useTranslations } from "next-intl";

import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  MatchingMethod,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import type { Program } from "@/interfaces/program";
import { CALENDAR_SUPPORT_AREA } from "@/lib/const";
import { isHeldMeeting } from "@/lib/meeting-status";
import { requestOutcomeFromMessage } from "@/lib/mentor-availability-days";

/** The meeting pages' translator and language, for the labels built here. */
export type MeetingContextTexts = {
  t: ReturnType<typeof useTranslations<"meetingPages.context">>;
  locale: string;
};

export function meetingCallHref(meetingId: string) {
  return `/meetings/research?id=${encodeURIComponent(meetingId)}`;
}

/** The mentor message the backend saves on a request that a meeting planned on the calendar made or accepted. */
const FROM_CALENDAR_MESSAGE = "Takvimden oluşturuldu";

/** Whether planning a meeting made this request, so nobody wrote it: its topic and summary are the agenda. */
export function isMadeForCalendarMeeting(
  request: Pick<MentorshipRequest, "mentorMessage" | "summary" | "supportArea">,
) {
  return (
    request.mentorMessage?.trim() === FROM_CALENDAR_MESSAGE &&
    request.summary === request.supportArea
  );
}

export function isCalendarOriginRequest(
  request: MentorshipRequest | null | undefined,
) {
  if (!request) return true;
  if (request.mentorMessage?.trim() === FROM_CALENDAR_MESSAGE) return true;
  const area = request.supportArea.trim();
  if (!area || area === CALENDAR_SUPPORT_AREA) return true;
  if (
    request.recommendationSnapshot?.matchingMethod === MatchingMethod.Profile
  ) {
    return false;
  }
  const summary = request.summary?.trim() ?? "";
  if (summary === `${area} — Mentorluk Görüşmesi`) return true;
  return Boolean(summary) && summary === area;
}

export function isProfileOriginRequest(
  request: MentorshipRequest | null | undefined,
) {
  if (!request) return false;
  return !isCalendarOriginRequest(request);
}

export function splitContextLines(value: string | null | undefined) {
  if (!value?.trim()) return [] as string[];
  return value
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*•\d.)]+\s*/, "").trim())
    .filter(Boolean);
}

/** The word a meeting's time line ends with. */
export type MeetingScheduleState =
  "noShow" | "cancelled" | "completed" | "started" | "planned" | "unconfirmed";

/**
 * Where a meeting stands, in the order the coordinators' meetings list decides it: the mentor's no-show mark
 * first, then a cancel, then a held meeting (completed, or confirmed while still SCHEDULED). A past meeting with
 * none of these is unconfirmed: nobody has said yet whether it happened.
 */
export function meetingScheduleState(
  meeting: Pick<
    MeetingItem,
    | "scheduledAt"
    | "durationMinutes"
    | "status"
    | "noShowAt"
    | "heldConfirmedAt"
  >,
  now = new Date(),
): MeetingScheduleState {
  if (meeting.noShowAt) return "noShow";
  if (meeting.status === MeetingStatus.Cancelled) return "cancelled";
  if (isHeldMeeting(meeting)) return "completed";
  const start = new Date(meeting.scheduledAt).getTime();
  const end = start + Math.max(1, meeting.durationMinutes || 60) * 60_000;
  if (now.getTime() < start) return "planned";
  if (now.getTime() <= end) return "started";
  return "unconfirmed";
}

export function meetingScheduleLabel(
  meeting: MeetingItem,
  { t, locale }: MeetingContextTexts,
  now = new Date(),
) {
  const start = new Date(meeting.scheduledAt);
  if (Number.isNaN(start.getTime())) return "";
  const end = new Date(
    start.getTime() + Math.max(1, meeting.durationMinutes || 60) * 60_000,
  );
  const sameDay = start.toDateString() === now.toDateString();
  const dayLabel = sameDay
    ? t("today")
    : new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(start);
  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
  const range = `${time.format(start)}–${time.format(end)}`;
  const statusLabel = t(meetingScheduleState(meeting, now));
  return `${dayLabel} · ${range} · ${statusLabel}`;
}

export function meetingCounterpartName(
  meeting: MeetingItem,
  request: MentorshipRequest | null | undefined,
  viewerIsMentor: boolean,
  { t }: MeetingContextTexts,
) {
  if (viewerIsMentor) {
    return (
      request?.organizationName ||
      meeting.organizationName ||
      request?.requestedForName ||
      request?.requesterName ||
      t("organization")
    );
  }
  return meeting.mentorName || request?.mentorName || t("mentor");
}

/**
 * The program a meeting belongs to, read from the mentorship request it was booked on. A meeting keeps no program of
 * its own, so one without a request (or whose request is not in the list) has none: `null`. While the requests are
 * not loaded, or failed to load, the answer is not known: `undefined`, so a screen shows nothing rather than claim
 * there is no program.
 */
export function meetingProgramName(
  meeting: Pick<MeetingItem, "mentorshipRequestId">,
  requests:
    readonly Pick<MentorshipRequest, "id" | "programName">[] | undefined,
): string | null | undefined {
  const requestId = meeting.mentorshipRequestId;
  if (!requestId) return null;
  if (!requests) return undefined;
  const request = requests.find((item) => item.id === requestId);
  return request?.programName?.trim() || null;
}

export function requestAgendaLines(
  request: MentorshipRequest | null | undefined,
  meeting: MeetingItem,
) {
  const fromSummary = splitContextLines(request?.summary);
  if (fromSummary.length > 0) return fromSummary;
  return splitContextLines(meeting.agenda);
}

export function requestExpectedOutcome(
  request: MentorshipRequest | null | undefined,
) {
  // Requests sent before the field existed keep the outcome inside the message.
  return (
    request?.expectedOutcome?.trim() ||
    requestOutcomeFromMessage(request?.requesterMessage)
  );
}

export function programsForOrganization(
  programs: Program[] | undefined,
  organizationId: string,
) {
  if (!programs?.length) return [] as Program[];
  return programs.filter((program) =>
    program.startups.some((startup) => startup.id === organizationId),
  );
}

export function isFirstMeetingWithMentor(
  meetings: MeetingItem[],
  meeting: MeetingItem,
) {
  const mentorId = meeting.mentorId;
  const organizationId = meeting.organizationId;
  if (!mentorId) return true;
  return !meetings.some(
    (item) =>
      item.id !== meeting.id &&
      item.mentorId === mentorId &&
      item.organizationId === organizationId &&
      isHeldMeeting(item),
  );
}

export function meetingInviteeLabels(
  room: MeetingItem[],
  { t }: MeetingContextTexts,
) {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const item of room) {
    const mentor = item.mentorName?.trim() || t("mentor");
    const org = item.organizationName?.trim() || t("startup");
    const label = `${mentor} · ${org}`;
    if (seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
  }
  return labels;
}
