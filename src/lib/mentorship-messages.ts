import type { MeetingItem } from "@/interfaces/meeting";
import {
  MentorshipRequestMessageType,
  MentorshipRequestStatus,
  type MentorshipRequest,
  type RequestMessage,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { isMadeForCalendarMeeting } from "@/lib/meeting-context";
import { withoutSlotLines } from "@/lib/mentor-availability-days";
import {
  isMeetingEnded,
  meetingsForRequest,
  mentorshipRequestAllowsMessaging,
  pickMeeting,
} from "@/lib/mentorship-workspace";
import { foldSearchText } from "@/lib/utils";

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

/** The viewer reads the chat of a request only as its mentor or its requester; a teammate's is between two others. */
export function isChatParticipant(
  request: Pick<MentorshipRequest, "requesterId">,
  role: MessagingRole,
  viewerId: string,
) {
  return role === UserRole.Mentor || request.requesterId === viewerId;
}

/** The one chat of a mentor and the person who wrote to them, over all their requests. */
export type MentorshipThread = {
  /** The other person's id. */
  key: string;
  /** Oldest first. */
  requests: MentorshipRequest[];
  newest: MentorshipRequest;
  /** Every request's messages, oldest first. */
  messages: RequestMessage[];
  /** When the chat last moved: its newest message, or its newest request while that is newer. */
  lastAt: string;
  unreadCount: number;
};

function threadOf(
  key: string,
  found: MentorshipRequest[],
  first: MentorshipRequest,
  role: MessagingRole,
): MentorshipThread {
  const requests = found
    .slice()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  const newest = requests.at(-1) ?? first;
  const messages = requests
    .flatMap((request) => request.messages)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  const lastMessageAt = messages.at(-1)?.createdAt ?? "";
  return {
    key,
    requests,
    newest,
    messages,
    lastAt: lastMessageAt > newest.createdAt ? lastMessageAt : newest.createdAt,
    unreadCount: requests.reduce(
      (total, request) => total + mentorshipUnreadCount(request, role),
      0,
    ),
  };
}

/** The viewer's chats, one per person, the one that moved last first. Closed requests stay in them. */
export function mentorshipThreads(
  requests: readonly MentorshipRequest[],
  role: MessagingRole,
  viewerId: string,
): MentorshipThread[] {
  const byPerson = new Map<string, MentorshipRequest[]>();
  for (const request of requests) {
    if (!isChatParticipant(request, role, viewerId)) continue;
    const key =
      role === UserRole.Mentor ? request.requesterId : request.mentorId;
    byPerson.set(key, [...(byPerson.get(key) ?? []), request]);
  }
  return [...byPerson]
    .flatMap(([key, [first, ...rest]]) =>
      first ? [threadOf(key, [first, ...rest], first, role)] : [],
    )
    .sort((left, right) => right.lastAt.localeCompare(left.lastAt));
}

/** The chat a request belongs to. */
export function threadWithRequest(
  threads: readonly MentorshipThread[],
  requestId: string | null,
) {
  return (
    threads.find((thread) =>
      thread.requests.some((request) => request.id === requestId),
    ) ?? null
  );
}

/**
 * The request a new message is saved on: the newest that still takes one. None when every request was refused or
 * withdrawn and the two never worked together, so the chat can only be read.
 */
export function messagingRequest(thread: MentorshipThread) {
  return (
    thread.requests.findLast(
      (request) =>
        request.takesMessages ??
        mentorshipRequestAllowsMessaging(request.status),
    ) ?? null
  );
}

/** The request a mentor plans a meeting on: none once its requester left the startup, as it would not be theirs. */
export function planningRequest(thread: MentorshipThread) {
  const request = messagingRequest(thread);
  return request?.requesterOnTeam === false ? null : request;
}

/** The newest mentorship of the two still going on. */
export function activeMentorship(thread: MentorshipThread) {
  return (
    thread.requests.findLast(
      (request) => request.status === MentorshipRequestStatus.Accepted,
    ) ?? null
  );
}

/** The last request the mentee wrote themselves, to fill in the next one from. */
export function lastWrittenRequest(thread: MentorshipThread) {
  return (
    thread.requests.findLast((request) => !isMadeForCalendarMeeting(request)) ??
    null
  );
}

/** Also those of the mentor and the startup that name no request, even when another meeting does name one. */
function threadMeetings(meetings: MeetingItem[], thread: MentorshipThread) {
  const unlinked = meetings.filter((meeting) => !meeting.mentorshipRequestId);
  return [
    ...new Set(
      thread.requests.flatMap((request) => [
        ...meetingsForRequest(meetings, request),
        ...meetingsForRequest(unlinked, request),
      ]),
    ),
  ];
}

/** The meeting to name above the chat: the next one, or else the last. */
export function threadMeeting(
  meetings: MeetingItem[],
  thread: MentorshipThread,
) {
  return pickMeeting(threadMeetings(meetings, thread));
}

/**
 * Another meeting can be planned from the chat while the two have none ahead of them or running. Not before the
 * meetings are known: one may be there.
 */
export function canPlanMeeting(
  meetings: MeetingItem[] | undefined,
  thread: MentorshipThread,
  now = new Date(),
) {
  if (!meetings) return false;
  return threadMeetings(meetings, thread).every((meeting) =>
    isMeetingEnded(meeting, now),
  );
}

export enum ChatEntryKind {
  Event = "event",
  Message = "message",
}

/** What happened to a request, told as a small line between the messages. */
export enum ChatEvent {
  Requested = "requested",
  MeetingPlanned = "meetingPlanned",
  MeetingCancelled = "meetingCancelled",
  Accepted = "accepted",
  Declined = "declined",
  Withdrawn = "withdrawn",
}

/** A mentor's question about a request; `isOpen` until the mentee answers it. */
export type ChatQuestion = {
  requestId: string;
  topic: string;
  isOpen: boolean;
};

export type ChatEntry =
  | {
      kind: ChatEntryKind.Event;
      id: string;
      at: string;
      event: ChatEvent;
      topic: string;
    }
  | {
      kind: ChatEntryKind.Message;
      id: string;
      at: string;
      message: RequestMessage;
      question: ChatQuestion | null;
      /** When the other side last read the request this message is saved on. */
      otherReadAt: string | null;
    };

function requestEvents(request: MentorshipRequest): ChatEntry[] {
  const line = (event: ChatEvent, at: string): ChatEntry => ({
    kind: ChatEntryKind.Event,
    id: `${request.id}:${event}`,
    at,
    event,
    topic: request.supportArea,
  });
  const isCalendarMade = isMadeForCalendarMeeting(request);
  const lines = [
    line(
      isCalendarMade ? ChatEvent.MeetingPlanned : ChatEvent.Requested,
      request.createdAt,
    ),
  ];
  if (request.acceptedAt && !isCalendarMade) {
    lines.push(line(ChatEvent.Accepted, request.acceptedAt));
  }
  // A closed request no longer changes, so its last change is the day it closed.
  const closedAt = request.updatedAt ?? request.createdAt;
  if (request.status === MentorshipRequestStatus.Declined) {
    lines.push(
      line(
        isCalendarMade ? ChatEvent.MeetingCancelled : ChatEvent.Declined,
        closedAt,
      ),
    );
  }
  if (request.status === MentorshipRequestStatus.Withdrawn) {
    lines.push(line(ChatEvent.Withdrawn, closedAt));
  }
  return lines;
}

/** The questions of this chat still waiting for the mentee's answer. */
export function openQuestions(thread: MentorshipThread): ChatQuestion[] {
  return chatEntries(thread, UserRole.Mentee).flatMap((entry) =>
    entry.kind === ChatEntryKind.Message && entry.question?.isOpen
      ? [entry.question]
      : [],
  );
}

/** The whole chat, oldest first: every message and file, with the story of its requests in between. */
export function chatEntries(
  thread: MentorshipThread,
  role: MessagingRole,
): ChatEntry[] {
  return thread.requests
    .flatMap((request) => {
      const isQuestion = (message: RequestMessage) =>
        message.messageType === MentorshipRequestMessageType.MentorQuestion;
      const lastQuestionId = request.messages.findLast(isQuestion)?.id;
      const otherReadAt =
        (role === UserRole.Mentor
          ? request.menteeReadAt
          : request.mentorReadAt) ?? null;
      const messages = request.messages.map((message): ChatEntry => ({
        kind: ChatEntryKind.Message,
        id: message.id,
        at: message.createdAt,
        message,
        question: isQuestion(message)
          ? {
              requestId: request.id,
              topic: request.supportArea,
              isOpen:
                request.status === MentorshipRequestStatus.MoreInfoRequested &&
                request.takesMessages !== false &&
                message.id === lastQuestionId,
            }
          : null,
        otherReadAt,
      }));
      return [...requestEvents(request), ...messages];
    })
    .sort((left, right) => left.at.localeCompare(right.at));
}

/** The chats a search finds by the other side's names, a topic or a message. */
export function searchThreads(
  threads: MentorshipThread[],
  query: string,
  role: MessagingRole,
  topicLabel: (value: string) => string,
) {
  const needle = foldSearchText(query.trim());
  if (!needle) return threads;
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
  return threads.filter((thread) => thread.requests.some(matches));
}
