import type {
  ChatEntry,
  ChatEntryKind,
  ChatQuestion,
} from "@/lib/mentorship-messages";
import type { DueTone } from "@/types/mentee-home";

export enum MobileTab {
  Home = "home",
  Calendar = "calendar",
  Tasks = "tasks",
  Startups = "startups",
  Messages = "messages",
}

export type MobileTabLink = {
  tab: MobileTab;
  href: string;
  icon: string;
};

export enum MobileButtonVariant {
  Neutral = "neutral",
  Primary = "primary",
  Secondary = "secondary",
  Ghost = "ghost",
}

export type MobileMeetingSummary = {
  id: string;
  title: string;
  whenChip: string;
  mentorName: string;
  mentorInitials: string;
  mentorDetail: string;
  timeLine: string;
  href: string;
};

export type MobileTaskPreview = {
  id: string;
  title: string;
  subtitle: string;
  dueLabel: string;
  dueTone: DueTone;
  href: string;
};

export type MobileMessagePreview = {
  id: string;
  name: string;
  initials: string;
  preview: string;
  time: string;
  href: string;
};

export enum MobileConversationKind {
  Mentorship = "mentorship",
  Program = "program",
  Announcement = "announcement",
}

export type MobileConversation = {
  id: string;
  kind: MobileConversationKind;
  name: string;
  initials: string;
  tag: string;
  /** A mentor's chat with a startup's requester: square startup avatar, tag names the startup. */
  isStartup: boolean;
  lastAt: string;
  time: string;
  preview: string;
  unreadCount: number;
  href: string;
};

export enum MobileChatItemKind {
  Day = "day",
  Event = "event",
  Message = "message",
}

export type MobileChatItem =
  | { kind: MobileChatItemKind.Day; id: string; label: string }
  | {
      kind: MobileChatItemKind.Event;
      id: string;
      entry: Extract<ChatEntry, { kind: ChatEntryKind.Event }>;
    }
  | {
      kind: MobileChatItemKind.Message;
      id: string;
      mine: boolean;
      body: string;
      fileName: string | null;
      /** The file's id, when it can be opened. */
      documentId: string | null;
      time: string;
      read: boolean;
      /** Set on a mentor's question about a request. */
      question: ChatQuestion | null;
    };

export enum MobileTaskSource {
  Mentorship = "mentorship",
  Process = "process",
  Program = "program",
  Feedback = "feedback",
}

export enum MobileTaskTone {
  Overdue = "overdue",
  Today = "today",
  Later = "later",
}

export type MobileTask = {
  id: string;
  source: MobileTaskSource;
  title: string;
  description: string | null;
  dueAt: Date | null;
  dueLabel: string;
  tone: MobileTaskTone;
  /** "Dün · Nihan Öztürk" */
  meta: string;
  assignedBy: string | null;
  assignedOn: string | null;
  chips: string[];
  completed: boolean;
  requestId: string | null;
  chatHref: string | null;
  webHref: string | null;
};

export type MobileTaskGroup = {
  key: string;
  label: string;
  urgent: boolean;
  tasks: MobileTask[];
};
