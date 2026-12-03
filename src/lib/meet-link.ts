import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import { MEET_LINK_POLL_LIMIT_MS, MEET_LINK_POLL_MS } from "@/lib/const";

export function normalizeMeetLink(value: string) {
  return value.trim();
}

export function meetLinkHref(value: string) {
  const link = normalizeMeetLink(value);
  if (!link) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(link)) return link;
  return `https://${link}`;
}

/**
 * The backend's job gives an upcoming mentor meeting a Meet link a minute or two
 * after it is saved, so until then the link is on its way rather than missing.
 */
export function isMeetLinkPending(
  meeting: MeetingItem | null | undefined,
  now = new Date(),
) {
  if (!meeting) return false;
  return (
    meeting.status === MeetingStatus.Scheduled &&
    Boolean(meeting.mentorId) &&
    !meeting.meetLink?.trim() &&
    new Date(meeting.scheduledAt).getTime() > now.getTime()
  );
}

/** The meetings being waited on and since when; null while none waits. */
export type MeetLinkWait = { ids: string[]; since: number } | null;

/**
 * Polls while a meeting waits for its link, for a few minutes at most so a link
 * that never comes (Google down, an in-person meeting) does not poll forever.
 * A newly waiting meeting, such as one just created, starts a fresh window.
 */
export function nextMeetLinkPoll(
  meetings: MeetingItem[] | undefined,
  wait: MeetLinkWait,
  now: number,
): { wait: MeetLinkWait; interval: number | false } {
  const at = new Date(now);
  const ids = (meetings ?? [])
    .filter((meeting) => isMeetLinkPending(meeting, at))
    .map((meeting) => meeting.id);
  if (ids.length === 0) return { wait: null, interval: false };
  const since =
    wait !== null && ids.every((id) => wait.ids.includes(id))
      ? wait.since
      : now;
  const next = { ids, since };
  return {
    wait: next,
    interval:
      now - next.since < MEET_LINK_POLL_LIMIT_MS ? MEET_LINK_POLL_MS : false,
  };
}

/** The newest copy of a meeting a dialog opened, so a link that arrives later shows up there. */
export function latestMeeting(meeting: MeetingItem, meetings: MeetingItem[]) {
  return meetings.find((item) => item.id === meeting.id) ?? meeting;
}
