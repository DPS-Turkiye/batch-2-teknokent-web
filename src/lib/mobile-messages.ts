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
  chatEntries,
  ChatEntryKind,
  mentorshipThreads,
  sharedFileName,
  sharedFileOf,
  type ChatQuestion,
  type MentorshipThread,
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

/** One chat's row: the mentor, or for a mentor the person with their startup beside the name. */
export function mentorshipConversation(
  thread: MentorshipThread,
  role: MessagingRole,
  { t, locale, topicLabel }: MobileTexts,
  now = new Date(),
): MobileConversation {
  const { newest, lastAt } = thread;
  const isStartup = role === UserRole.Mentor;
  const name = isStartup
    ? (newest.requesterName ?? newest.organizationName ?? t("meeting.startup"))
    : newest.mentorName;
  const last = thread.messages.at(-1);
  return {
    id: newest.id,
    kind: MobileConversationKind.Mentorship,
    name,
    initials: initials(name),
    tag: isStartup
      ? ((newest.requesterName && newest.organizationName) ?? "")
      : t("meeting.mentor"),
    isStartup,
    lastAt,
    time: conversationTime(lastAt, now, locale),
    preview: last ? previewOf(last.body) : topicLabel(newest.supportArea),
    unreadCount: thread.unreadCount,
    href: mobileChatHref(MobileConversationKind.Mentorship, newest.id),
  };
}

/** One row per person, with all their requests in it. */
export function groupedMentorshipConversations(
  requests: MentorshipRequest[],
  role: MessagingRole,
  viewerId: string,
  texts: MobileTexts,
  now = new Date(),
) {
  return mentorshipThreads(requests, role, viewerId).map((thread) =>
    mentorshipConversation(thread, role, texts, now),
  );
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
  // A mentor also finds a person by their startup.
  return conversations.filter((conversation) =>
    [conversation.name, conversation.isStartup ? conversation.tag : ""].some(
      (text) => text.toLocaleLowerCase(locale).includes(needle),
    ),
  );
}

type DatedItem = { at: string; item: MobileChatItem };

function withDaySeparators(
  dated: DatedItem[],
  locale: string,
  now: Date,
): MobileChatItem[] {
  const items: MobileChatItem[] = [];
  let lastDay = "";
  for (const { at, item } of dated) {
    const day = messageDayLabel(at, now, locale);
    if (day !== lastDay) {
      items.push({
        kind: MobileChatItemKind.Day,
        id: `day-${at}`,
        label: day,
      });
      lastDay = day;
    }
    items.push(item);
  }
  return items;
}

function messageItem(
  line: ChatLine,
  otherReadAt: string | null | undefined,
  locale: string,
  question: ChatQuestion | null = null,
): DatedItem {
  const file = sharedFileOf(line);
  return {
    at: line.createdAt,
    item: {
      kind: MobileChatItemKind.Message,
      id: line.id,
      mine: line.mine,
      body: line.body,
      fileName: file?.name ?? null,
      documentId: file?.documentId ?? null,
      time: messageTime(line.createdAt, locale),
      read: readBy(line, otherReadAt),
      question,
    },
  };
}

/** Ticks show on the viewer's own messages once the other side has read past them. */
export function mentorshipChatItems(
  thread: MentorshipThread,
  role: MessagingRole,
  viewerId: string,
  locale: string,
  now = new Date(),
) {
  return withDaySeparators(
    chatEntries(thread, role).map((entry): DatedItem => {
      if (entry.kind === ChatEntryKind.Event) {
        return {
          at: entry.at,
          item: { kind: MobileChatItemKind.Event, id: entry.id, entry },
        };
      }
      const { message } = entry;
      return messageItem(
        {
          ...message,
          mine: message.authorId === viewerId,
          body: withoutSlotLines(message.body),
        },
        entry.otherReadAt,
        locale,
        entry.question,
      );
    }),
    locale,
    now,
  );
}

export function programChatItems(
  messages: CoordinatorMessage[],
  otherSideReadAt: string | null | undefined,
  locale: string,
  now = new Date(),
) {
  return withDaySeparators(
    messages.map((line) => messageItem(line, otherSideReadAt, locale)),
    locale,
    now,
  );
}

/** Mentors: "Prosperi · METU Stars 2026", without the parts nobody filled in. */
export function mentorshipChatSubtitle(
  conversation: MobileConversation,
  programName: string | null = null,
) {
  return [conversation.tag, programName].filter(Boolean).join(" · ");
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
  return withDaySeparators(
    lines.map((line) => messageItem(line, null, locale)),
    locale,
    now,
  );
}
