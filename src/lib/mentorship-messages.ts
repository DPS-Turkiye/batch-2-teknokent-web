import type {
  MentorshipRequest,
  RequestMessage,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { withoutSlotLines } from "@/lib/mentor-availability-days";
import { mentorshipRequestAllowsMessaging } from "@/lib/mentorship-workspace";
import { foldSearchText, formatDayMonth, formatTime } from "@/lib/utils";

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

/** The file a message carries. Without a document id it was deleted, or never linked, and cannot be opened. */
export function sharedFileOf({
  body,
  documentId = null,
  fileName,
}: Pick<RequestMessage, "body" | "documentId" | "fileName">) {
  const name = fileName ?? sharedFileName(body);
  return name ? { name, documentId } : null;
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

/**
 * The threads a search finds by the other side's names, a topic or a message. `topic` is the newest one that
 * matched, or the thread's newest without a search. `opensId` is what clicking the row opens: that topic, unless
 * the one already open (`openId`) matches too, so clicking the open row again does not move the reader away.
 */
export function searchThreads(
  threads: MentorshipThread[],
  query: string,
  role: MessagingRole,
  topicLabel: (value: string) => string,
  openId: string | null,
) {
  const needle = foldSearchText(query.trim());
  const matches = (request: MentorshipRequest) =>
    [
      ...(role === UserRole.Mentor
        ? [request.requesterName, request.organizationName]
        : [request.mentorName]),
      request.supportArea,
      topicLabel(request.supportArea),
      request.summary,
      ...request.messages.map((message) => withoutSlotLines(message.body)),
    ].some((text) => text && foldSearchText(text).includes(needle));
  return threads.flatMap((thread) => {
    const found = needle ? thread.topics.filter(matches) : thread.topics;
    const [topic] = found;
    if (!topic) return [];
    const isOpenFound = found.some((request) => request.id === openId);
    return [
      { thread, topic, opensId: isOpenFound && openId ? openId : topic.id },
    ];
  });
}

export type TopicTab = {
  id: string;
  label: string;
  unreadCount: number;
  isCurrent: boolean;
};

/** A thread's topics as tabs. Topics asked for more than once carry their request's date, or time, to tell them apart. */
export function topicTabs(
  topics: MentorshipRequest[],
  currentId: string,
  role: MessagingRole,
  {
    locale,
    topicLabel,
  }: { locale: string; topicLabel: (value: string) => string },
): TopicTab[] {
  const labelled = topics.map((request) => {
    const topic = topicLabel(request.supportArea);
    const dated = `${topic} · ${formatDayMonth(new Date(request.createdAt), locale)}`;
    return {
      request,
      topic,
      dated,
      timed: `${dated} ${formatTime(request.createdAt, locale)}`,
    };
  });
  return labelled.map(({ request, topic, dated, timed }) => {
    const sameTopic = labelled.filter((other) => other.topic === topic);
    const sameDay = sameTopic.filter((other) => other.dated === dated);
    return {
      id: request.id,
      label:
        sameTopic.length === 1 ? topic : sameDay.length === 1 ? dated : timed,
      unreadCount: mentorshipUnreadCount(request, role),
      isCurrent: request.id === currentId,
    };
  });
}
