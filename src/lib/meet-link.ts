import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  MEET_LINK_FALLBACK_LEAD_MS,
  MEET_LINK_POLL_LIMIT_MS,
  MEET_LINK_POLL_MS,
} from "@/lib/const";
import { httpUrlOrNull } from "@/lib/utils";

export function normalizeMeetLink(value: string) {
  return value.trim();
}

export function meetLinkHref(value: string) {
  const link = normalizeMeetLink(value);
  if (!link) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(link)) return link;
  return `https://${link}`;
}

function lacksMeetLink(meeting: MeetingItem) {
  return (
    meeting.status === MeetingStatus.Scheduled && !meeting.meetLink?.trim()
  );
}

/**
 * The backend's job gives an upcoming online meeting a Meet link a minute or two
 * after it is saved, so until then the link is on its way rather than missing.
 */
export function isMeetLinkPending(
  meeting: MeetingItem | null | undefined,
  now = new Date(),
) {
  if (!meeting) return false;
  // shortcut: a backend that sends no `inPerson` yet makes links for mentor meetings only; drop once it is released.
  const isMadeByMenton =
    meeting.inPerson === undefined
      ? Boolean(meeting.mentorId)
      : !meeting.inPerson;
  return (
    isMadeByMenton &&
    lacksMeetLink(meeting) &&
    new Date(meeting.scheduledAt).getTime() > now.getTime()
  );
}

/**
 * Menton makes every link, so people add one only when it is still missing from
 * shortly before the start until the planned end. A backend that sends no
 * `inPerson` yet would refuse it, so nobody is asked then.
 */
export function canAddMeetLink(meeting: MeetingItem, now: Date) {
  const start = new Date(meeting.scheduledAt).getTime();
  return (
    meeting.inPerson === false &&
    lacksMeetLink(meeting) &&
    now.getTime() >= start - MEET_LINK_FALLBACK_LEAD_MS &&
    now.getTime() < start + meeting.durationMinutes * 60_000
  );
}

const MEETING_PROVIDER_URL =
  /https:\/\/(?:[\w-]+\.)*(?:meet\.google\.com|zoom\.us|teams\.microsoft\.com|teams\.live\.com|webex\.com)\/[^\s<>"\\]+/i;

/**
 * The link an outside calendar event is held at: the first of its own `links`,
 * else a known provider's link inside `text` (invitations often keep it only in
 * the description), else its `place` when that is a web address. A place such as
 * "Room 3" is no link, and Menton then makes one.
 */
export function eventMeetingLink(
  links: (string | undefined)[],
  text: string,
  place?: string,
): string | undefined {
  for (const link of links) {
    const url = httpUrlOrNull(link);
    if (url) return url;
  }
  const inText = MEETING_PROVIDER_URL.exec(text)?.[0].replace(
    /[).,;:!?\]]+$/,
    "",
  );
  return inText ?? httpUrlOrNull(place) ?? undefined;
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
