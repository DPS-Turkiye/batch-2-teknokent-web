import type {
  CoordinatorConversation,
  CoordinatorMessage,
} from "@/interfaces/coordinator-conversation";
import type { MeetingItem } from "@/interfaces/meeting";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import {
  MobileChatItemKind,
  MobileConversationKind,
  type MobileChatItem,
  type MobileConversation,
} from "@/interfaces/mobile";
import type { AnnouncementThread } from "@/interfaces/program-announcement";
import { UserRole } from "@/interfaces/session";
import {
  conversationTime,
  messageDayLabel,
  messageTime,
} from "@/lib/coordinator-messages";
import { withoutSlotLines } from "@/lib/mentor-availability-days";
import {
  lastActivityAt,
  latestMessage,
  mentorshipThreadKey,
  mentorshipThreads,
  mentorshipUnreadCount,
  sharedFileName,
  sharedFileOf,
  type MessagingRole,
} from "@/lib/mentorship-messages";
import { mobileChatHref, type MobileTexts } from "@/lib/mobile";
import { meetingDayAndTime } from "@/lib/mobile-home";
import { initials } from "@/lib/utils";

type ChatLine = {
  id: string;
  createdAt: string;
  mine: boolean;
  body: string;
  documentId?: string | null;
  fileName?: string | null;
};

function readBy(line: ChatLine, otherReadAt: string | null | undefined) {
  return line.mine && otherReadAt != null && line.createdAt <= otherReadAt;
}

function previewOf(body: string) {
  const fileName = sharedFileName(body);
  return fileName ? `📎 ${fileName}` : withoutSlotLines(body);
}

export function mentorshipConversation(
  request: MentorshipRequest,
  role: MessagingRole,
  { t, locale, topicLabel }: MobileTexts,
  now = new Date(),
): MobileConversation {
  const isStartup = role === UserRole.Mentor;
  const startup = t("meeting.startup");
  const name = isStartup
    ? (request.organizationName ?? request.requesterName ?? startup)
    : request.mentorName;
  const last = latestMessage(request);
  const lastAt = lastActivityAt(request);
  return {
    id: request.id,
    kind: MobileConversationKind.Mentorship,
    name,
    initials: initials(name),
    tag: isStartup ? (request.requesterName ?? startup) : t("meeting.mentor"),
    isStartup,
    lastAt,
    time: conversationTime(lastAt, now, locale),
    // Several requests can share a mentor; the topic tells the empty ones apart.
    preview: last ? previewOf(last.body) : topicLabel(request.supportArea),
    unreadCount: mentorshipUnreadCount(request, role),
    href: mobileChatHref(MobileConversationKind.Mentorship, request.id),
  };
}

/** One row per mentor or startup: the newest thread, with the unread of all its topics. */
export function groupedMentorshipConversations(
  requests: MentorshipRequest[],
  role: MessagingRole,
  texts: MobileTexts,
  now = new Date(),
) {
  return mentorshipThreads(requests, role).map((thread) => ({
    ...mentorshipConversation(thread.newest, role, texts, now),
    unreadCount: thread.unreadCount,
  }));
}

export type ThreadTopic = {
  id: string;
  topic: string;
  unreadCount: number;
  href: string;
  isCurrent: boolean;
};

/** The other requests with the same mentor or startup, newest first, to switch between in the chat. */
export function threadTopics(
  requests: MentorshipRequest[],
  current: MentorshipRequest,
  role: MessagingRole,
  texts: MobileTexts,
): ThreadTopic[] {
  const key = mentorshipThreadKey(current, role);
  const thread = mentorshipThreads(requests, role).find(
    (item) => item.key === key,
  );
  return (thread?.topics ?? []).map((request) => ({
    id: request.id,
    topic: texts.topicLabel(request.supportArea),
    unreadCount: mentorshipUnreadCount(request, role),
    href: mobileChatHref(MobileConversationKind.Mentorship, request.id),
    isCurrent: request.id === current.id,
  }));
}

export function programConversation(
  conversation: CoordinatorConversation,
  { t, locale }: MobileTexts,
  now = new Date(),
): MobileConversation {
  const name = conversation.programName ?? t("messages.programTag");
  return {
    id: conversation.id,
    kind: MobileConversationKind.Program,
    name,
    initials: initials(name),
    tag: t("messages.programTag"),
    isStartup: false,
    lastAt: conversation.lastMessageAt ?? "",
    time: conversationTime(conversation.lastMessageAt, now, locale),
    preview: conversation.lastMessagePreview ?? t("messages.noMessagesYet"),
    unreadCount: conversation.unreadCount ?? (conversation.unread ? 1 : 0),
    href: mobileChatHref(MobileConversationKind.Program, conversation.id),
  };
}

export function newestFirst(conversations: MobileConversation[]) {
  return conversations
    .slice()
    .sort((left, right) => right.lastAt.localeCompare(left.lastAt));
}

export function searchConversations(
  conversations: MobileConversation[],
  query: string,
  locale: string,
) {
  const needle = query.trim().toLocaleLowerCase(locale);
  if (!needle) return conversations;
  // A startup thread is also found by the person who wrote in.
  return conversations.filter((conversation) =>
    [conversation.name, conversation.isStartup ? conversation.tag : ""].some(
      (text) => text.toLocaleLowerCase(locale).includes(needle),
    ),
  );
}

function withDaySeparators(
  lines: ChatLine[],
  otherReadAt: string | null | undefined,
  locale: string,
  now: Date,
): MobileChatItem[] {
  const items: MobileChatItem[] = [];
  let lastDay = "";
  for (const line of lines) {
    const day = messageDayLabel(line.createdAt, now, locale);
    if (day !== lastDay) {
      items.push({
        kind: MobileChatItemKind.Day,
        id: `day-${line.createdAt}`,
        label: day,
      });
      lastDay = day;
    }
    const file = sharedFileOf(line);
    items.push({
      kind: MobileChatItemKind.Message,
      id: line.id,
      mine: line.mine,
      body: line.body,
      fileName: file?.name ?? null,
      documentId: file?.documentId ?? null,
      time: messageTime(line.createdAt, locale),
      read: readBy(line, otherReadAt),
    });
  }
  return items;
}

/** Ticks show on the viewer's own messages once the other side has read past them. */
export function mentorshipChatItems(
  request: MentorshipRequest,
  role: MessagingRole,
  viewerId: string,
  locale: string,
  now = new Date(),
) {
  const otherReadAt =
    role === UserRole.Mentor ? request.menteeReadAt : request.mentorReadAt;
  const lines = request.messages
    .slice()
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .map((message) => ({
      ...message,
      mine: message.authorId === viewerId,
      body: withoutSlotLines(message.body),
    }));
  return withDaySeparators(lines, otherReadAt, locale, now);
}

export function programChatItems(
  messages: CoordinatorMessage[],
  otherSideReadAt: string | null | undefined,
  locale: string,
  now = new Date(),
) {
  return withDaySeparators(messages, otherSideReadAt, locale, now);
}

/** Mentors: "METU Stars 2026 · Gamze Kozak", or the topic when no program is known. */
export function mentorshipChatSubtitle(
  request: MentorshipRequest,
  role: MessagingRole,
  { t, topicLabel }: MobileTexts,
  programName: string | null = null,
) {
  const topic = topicLabel(request.supportArea);
  if (role !== UserRole.Mentor) return `${t("meeting.mentor")} · ${topic}`;
  return [programName, request.requesterName, programName ? null : topic]
    .filter(Boolean)
    .join(" · ");
}

export function nextMeetingStrip(
  meeting: MeetingItem,
  { t, locale }: MobileTexts,
  now = new Date(),
) {
  return t(
    "messages.nextMeetingStrip",
    meetingDayAndTime(meeting, locale, now),
  );
}

/** A program's read-only Duyurular thread in the phone's Mesajlar. */
export function announcementConversation(
  thread: AnnouncementThread,
  { t, locale }: MobileTexts,
  now = new Date(),
): MobileConversation {
  const lastAt = thread.latest?.createdAt ?? "";
  return {
    id: thread.programId,
    kind: MobileConversationKind.Announcement,
    name: t("messages.announcementThread", { program: thread.programName }),
    initials: initials(thread.programName),
    tag: t("messages.announcementTag"),
    isStartup: false,
    lastAt,
    time: conversationTime(lastAt || null, now, locale),
    preview: thread.latest?.body ?? t("messages.noMessagesYet"),
    unreadCount: 0,
    href: mobileChatHref(MobileConversationKind.Announcement, thread.programId),
  };
}

export function announcementChatItems(
  thread: AnnouncementThread,
  locale: string,
  now = new Date(),
) {
  const lines = [...thread.announcements].reverse().map((announcement) => ({
    id: announcement.id,
    createdAt: announcement.createdAt,
    mine: false,
    body: announcement.body,
  }));
  return withDaySeparators(lines, null, locale, now);
}
