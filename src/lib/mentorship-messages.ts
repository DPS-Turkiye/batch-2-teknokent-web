import type {
  MentorshipRequest,
  RequestMessage,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { withoutSlotLines } from "@/lib/mentor-availability-days";
import { mentorshipRequestAllowsMessaging } from "@/lib/mentorship-workspace";
import { formatDayMonth } from "@/lib/utils";

export type MessagingRole = UserRole.Mentee | UserRole.Mentor;

/** A shared file travels as a plain message with this prefix and the file name. */
export const SHARED_FILE_PREFIX = "Dosya paylaşıldı:";

export function sharedFileMessage(fileName: string) {
  return `${SHARED_FILE_PREFIX} ${fileName}`;
}

export function sharedFileName(body: string) {
  return body.startsWith(SHARED_FILE_PREFIX)
    ? body.slice(SHARED_FILE_PREFIX.length).trim()
    : null;
}

/** Messages from the other side written after the viewer's side last read the thread. */
export function mentorshipUnreadCount(
  request: MentorshipRequest,
  role: MessagingRole,
) {
  const viewerIsMentor = role === UserRole.Mentor;
  const readAt = viewerIsMentor ? request.mentorReadAt : request.menteeReadAt;
  return request.messages.filter(
    (message) =>
      (message.authorId === request.mentorId) !== viewerIsMentor &&
      (readAt == null || message.createdAt > readAt),
  ).length;
}

export function latestMessage(request: MentorshipRequest) {
  return request.messages.reduce<RequestMessage | null>(
    (latest, message) =>
      !latest || message.createdAt > latest.createdAt ? message : latest,
    null,
  );
}

/** When the chat last moved: its newest message, or the request itself while nobody wrote. */
export function lastActivityAt(request: MentorshipRequest) {
  return latestMessage(request)?.createdAt ?? request.createdAt;
}

// Mentees see one thread per mentor, mentors one per startup; each request's topic is a tab inside it.
export function mentorshipThreadKey(
  request: MentorshipRequest,
  role: MessagingRole,
) {
  return role === UserRole.Mentor ? request.organizationId : request.mentorId;
}

export type MentorshipThread = {
  key: string;
  newest: MentorshipRequest;
  /** Every open request with this mentor or startup, newest first. */
  topics: MentorshipRequest[];
  unreadCount: number;
};

/** One thread per mentor or startup, newest first, from the requests that still allow messaging. */
export function mentorshipThreads(
  requests: MentorshipRequest[],
  role: MessagingRole,
): MentorshipThread[] {
  const threads = new Map<string, MentorshipThread>();
  const newestFirst = requests
    .filter((request) => mentorshipRequestAllowsMessaging(request.status))
    .sort((left, right) =>
      lastActivityAt(right).localeCompare(lastActivityAt(left)),
    );
  for (const request of newestFirst) {
    const key = mentorshipThreadKey(request, role);
    const unreadCount = mentorshipUnreadCount(request, role);
    const thread = threads.get(key);
    if (thread) {
      thread.topics.push(request);
      thread.unreadCount += unreadCount;
    } else {
      threads.set(key, {
        key,
        newest: request,
        topics: [request],
        unreadCount,
      });
    }
  }
  return [...threads.values()];
}

type TopicTexts = { locale: string; topicLabel: (value: string) => string };

/**
 * The threads a search finds by the other side's names, a topic or a message. `topic` is the newest one that
 * matched, so opening the row lands on what was searched for; without a search it is the thread's newest.
 */
export function searchThreads(
  threads: MentorshipThread[],
  query: string,
  role: MessagingRole,
  { locale, topicLabel }: TopicTexts,
) {
  const needle = query.trim().toLocaleLowerCase(locale);
  const matches = (request: MentorshipRequest) =>
    [
      ...(role === UserRole.Mentor
        ? [request.requesterName, request.organizationName]
        : [request.mentorName]),
      request.supportArea,
      topicLabel(request.supportArea),
      request.summary,
      ...request.messages.map((message) => withoutSlotLines(message.body)),
    ].some((text) => text?.toLocaleLowerCase(locale).includes(needle));
  return threads.flatMap((thread) => {
    const topic = needle ? thread.topics.find(matches) : thread.newest;
    return topic ? [{ thread, topic }] : [];
  });
}

export type TopicTab = {
  id: string;
  label: string;
  unreadCount: number;
  isCurrent: boolean;
};

/** A thread's topics as tabs. Topics asked for more than once carry their request's date to tell them apart. */
export function topicTabs(
  topics: MentorshipRequest[],
  currentId: string,
  role: MessagingRole,
  { locale, topicLabel }: TopicTexts,
): TopicTab[] {
  const labels = topics.map((request) => topicLabel(request.supportArea));
  return topics.map((request) => {
    const label = topicLabel(request.supportArea);
    const isRepeated = labels.filter((other) => other === label).length > 1;
    return {
      id: request.id,
      label: isRepeated
        ? `${label} · ${formatDayMonth(new Date(request.createdAt), locale)}`
        : label,
      unreadCount: mentorshipUnreadCount(request, role),
      isCurrent: request.id === currentId,
    };
  });
}
