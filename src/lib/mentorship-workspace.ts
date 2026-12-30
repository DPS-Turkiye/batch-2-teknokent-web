import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { MENTOR_MENTORSHIPS_TABS, MENTORSHIPS_TABS } from "@/lib/const";
import { isOneOf } from "@/lib/enum";
import { meetingCallHref as callHref } from "@/lib/meeting-context";
import { isHeldMeeting } from "@/lib/meeting-status";
import { pickUpcomingMeetings } from "@/lib/upcoming-meetings";
import {
  MentorReviewMode,
  MentorshipLinkKind,
  MentorshipWorkspaceTab,
} from "@/types/mentorship";

/** The mentee's Mentorluklarım tab from `?tab=`; without one it opens on the first tab, Mentor Havuzu. */
export function menteeWorkspaceTab(
  value: string | null,
): MentorshipWorkspaceTab {
  return isOneOf(MENTORSHIPS_TABS, value)
    ? value
    : MentorshipWorkspaceTab.MentorPool;
}

/** The mentor's Mentorluklarım tab from `?tab=`; without one it opens on Aktif. */
export function mentorWorkspaceTab(
  value: string | null,
): MentorshipWorkspaceTab {
  return isOneOf(MENTOR_MENTORSHIPS_TABS, value)
    ? value
    : MentorshipWorkspaceTab.Active;
}

export function meetingsForRequest(
  meetings: MeetingItem[],
  request: MentorshipRequest,
) {
  // A cancelled meeting stays on record but is no meeting of the request: it can be planned again.
  const live = meetings.filter(
    (meeting) => meeting.status !== MeetingStatus.Cancelled,
  );
  const linked = live.filter(
    (meeting) => meeting.mentorshipRequestId === request.id,
  );
  if (linked.length > 0) return linked;
  return live.filter(
    (meeting) =>
      !meeting.mentorshipRequestId &&
      meeting.mentorId === request.mentorId &&
      meeting.organizationId === request.organizationId,
  );
}

/** Whether the meeting's start time has come; an unreadable start counts as not started. */
export function hasMeetingStarted(meeting: MeetingItem, now = new Date()) {
  const startMs = new Date(meeting.scheduledAt).getTime();
  return !Number.isNaN(startMs) && startMs <= now.getTime();
}

export function isMeetingEnded(meeting: MeetingItem, now = new Date()) {
  const startMs = new Date(meeting.scheduledAt).getTime();
  if (Number.isNaN(startMs)) return meeting.status === MeetingStatus.Completed;
  // A meeting marked completed before its start has not been held, so it asks for no feedback yet.
  if (startMs > now.getTime()) return false;
  if (meeting.status === MeetingStatus.Completed) return true;
  const durationMs = Math.max(1, meeting.durationMinutes || 60) * 60_000;
  return now.getTime() > startMs + durationMs;
}

export function requestHasConfirmedMeeting(
  meetings: MeetingItem[],
  request: MentorshipRequest,
) {
  return meetingsForRequest(meetings, request).length > 0;
}

export function pickRequestMeeting(
  meetings: MeetingItem[],
  request: MentorshipRequest,
  now = new Date(),
) {
  return pickMeeting(meetingsForRequest(meetings, request), now);
}

/** The next of these meetings, or the last one once they are all over. */
export function pickMeeting(related: MeetingItem[], now = new Date()) {
  const open = related.filter((meeting) => !isMeetingEnded(meeting, now));
  if (open.length > 0) {
    const upcoming = pickUpcomingMeetings(open).nextMeeting;
    if (upcoming) return upcoming;
    return (
      open
        .slice()
        .sort(
          (left, right) =>
            new Date(left.scheduledAt).getTime() -
            new Date(right.scheduledAt).getTime(),
        )[0] ?? null
    );
  }

  return (
    related
      .slice()
      .sort(
        (left, right) =>
          new Date(right.scheduledAt).getTime() -
          new Date(left.scheduledAt).getTime(),
      )[0] ?? null
  );
}

export function requestHasOpenMeeting(
  meetings: MeetingItem[],
  request: MentorshipRequest,
  now = new Date(),
) {
  return meetingsForRequest(meetings, request).some(
    (meeting) => !isMeetingEnded(meeting, now),
  );
}

export function requestHasEndedMeeting(
  meetings: MeetingItem[],
  request: MentorshipRequest,
  now = new Date(),
) {
  return meetingsForRequest(meetings, request).some((meeting) =>
    isMeetingEnded(meeting, now),
  );
}

export function meetingCallHref(meetingId: string) {
  return callHref(meetingId);
}

export function menteeRequestStatusHref(id: string) {
  return `/mentor-request/status?id=${encodeURIComponent(id)}`;
}

export function menteeRequestDetailHref(id: string) {
  return `/mentor-request/detail?id=${encodeURIComponent(id)}`;
}

/**
 * Where the mentee opens a request. An open one needs the status page: picking a proposed time, answering a
 * question, booking and withdrawing are only there, and the details page can only show a request.
 */
export function menteeRequestHref(request: MentorshipRequest) {
  return mentorshipRequestAllowsMessaging(request.status)
    ? menteeRequestStatusHref(request.id)
    : menteeRequestDetailHref(request.id);
}

/** The request behind a mentorship, from the viewer's side. */
export function mentorshipRequestPageHref(
  request: MentorshipRequest,
  viewerIsMentor: boolean,
) {
  return viewerIsMentor
    ? mentorRequestStartupHref(request.id)
    : menteeRequestStatusHref(request.id);
}

/** An active mentorship opens its meeting once one exists, and its request until then. */
export function activeMentorshipLink(
  request: MentorshipRequest,
  meeting: MeetingItem | null | undefined,
  viewerIsMentor: boolean,
) {
  return meeting
    ? { kind: MentorshipLinkKind.Meeting, href: meetingCallHref(meeting.id) }
    : {
        kind: MentorshipLinkKind.Request,
        href: mentorshipRequestPageHref(request, viewerIsMentor),
      };
}

export function meetingAboutHref(meetingId: string) {
  return `/meetings/research/about?id=${encodeURIComponent(meetingId)}`;
}

export function meetingFeedbackHref(meetingId: string) {
  return `/meetings/research/feedback?id=${encodeURIComponent(meetingId)}`;
}

export function assistantMeetingHref(meetingId: string) {
  return `/assistant?meetingId=${encodeURIComponent(meetingId)}`;
}

export function endedMeetingsForRequest(
  meetings: MeetingItem[],
  request: MentorshipRequest,
  now = new Date(),
) {
  return meetingsForRequest(meetings, request)
    .filter((meeting) => isMeetingEnded(meeting, now))
    .sort(
      (left, right) =>
        new Date(right.scheduledAt).getTime() -
        new Date(left.scheduledAt).getTime(),
    );
}

export function mentorshipPeriodLabel(
  meetings: MeetingItem[],
  request: MentorshipRequest,
  locale: string,
) {
  const format = new Intl.DateTimeFormat(locale, {
    month: "short",
    year: "numeric",
  });
  const times = meetingsForRequest(meetings, request)
    .map((meeting) => new Date(meeting.scheduledAt).getTime())
    .filter((time) => !Number.isNaN(time));
  if (times.length === 0) {
    const created = new Date(request.createdAt);
    return Number.isNaN(created.getTime()) ? "" : format.format(created);
  }
  const first = format.format(new Date(Math.min(...times)));
  const last = format.format(new Date(Math.max(...times)));
  return first === last ? first : `${first} – ${last}`;
}

export function mentorshipTopics(
  meetings: MeetingItem[],
  request: MentorshipRequest,
) {
  const agendas = meetingsForRequest(meetings, request)
    .map((meeting) => meeting.agenda?.trim())
    .filter((agenda): agenda is string => Boolean(agenda));
  const unique = [...new Set(agendas)];
  return unique.length > 0 ? unique.join(", ") : request.supportArea;
}

export function requestProgressPercent(
  meetings: MeetingItem[],
  request: MentorshipRequest,
) {
  const related = meetingsForRequest(meetings, request);
  const completed = related.filter(isHeldMeeting).length;
  return Math.min(90, 8 + completed * 18);
}

export function mentorWorkspaceName(
  request: MentorshipRequest,
  fallback: string,
) {
  return (
    request.organizationName ||
    request.requestedForName ||
    request.requesterName ||
    fallback
  );
}

export function mentorWorkspacePerson(request: MentorshipRequest) {
  return request.requestedForName || request.requesterName || "";
}

export function menteeRequestOwnerLabel(request: MentorshipRequest) {
  return (
    request.requestedForName?.trim() || request.requesterName?.trim() || ""
  );
}

export function mentorRequestMessagesHref(id: string) {
  return `/mentor-dashboard/messages?request=${encodeURIComponent(id)}`;
}

export function menteeRequestMessagesHref(id: string) {
  return `/messages?request=${encodeURIComponent(id)}`;
}

export function mentorshipRequestAllowsMessaging(
  status: MentorshipRequestStatus,
) {
  return (
    status === MentorshipRequestStatus.Pending ||
    status === MentorshipRequestStatus.MoreInfoRequested ||
    status === MentorshipRequestStatus.CounterProposed ||
    status === MentorshipRequestStatus.Accepted
  );
}

/** The mentor asked something or proposed times, and the request waits for the mentee's answer. */
export function awaitsMenteeAnswer(status: MentorshipRequestStatus) {
  return (
    status === MentorshipRequestStatus.MoreInfoRequested ||
    status === MentorshipRequestStatus.CounterProposed
  );
}

/** The statuses the mentor can still answer, so also propose another time on. */
export function awaitsMentorDecision(status: MentorshipRequestStatus) {
  return (
    status === MentorshipRequestStatus.Pending ||
    status === MentorshipRequestStatus.MoreInfoRequested
  );
}

export function mentorRequestStartupHref(id: string) {
  return `/mentorships/requests/${encodeURIComponent(id)}`;
}

export const MENTOR_REVIEW_PARAM = "review";

/** The request page with the "propose other times" form already open. */
export function mentorRequestProposeHref(id: string) {
  return `${mentorRequestStartupHref(id)}?${MENTOR_REVIEW_PARAM}=${MentorReviewMode.Propose}`;
}

export function formatRequestSentAt(
  createdAt: string,
  now = new Date(),
  locale = "tr",
) {
  const date = new Date(createdAt);
  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  const sameDay = (left: Date, right: Date) =>
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate();
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (sameDay(date, now)) return `${relative.format(0, "day")} ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) {
    return `${relative.format(-1, "day")} ${time}`;
  }
  const day = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
  }).format(date);
  return `${day} ${time}`;
}
