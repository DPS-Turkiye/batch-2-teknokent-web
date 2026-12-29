"use client";

import { Paperclip, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";

import {
  AnnouncementPane,
  AnnouncementThreadList,
} from "@/components/announcements";
import { SharedFileCard } from "@/components/common/shared-file-card";
import { UnreadBadge } from "@/components/common/unread-badge";
import { AppShell } from "@/components/hoc/app-shell";
import { PlanWithMentorDialog } from "@/components/mentors/plan-with-mentor-dialog";
import {
  AnsweringNote,
  ChatEventLine,
  ChatQuestionHeader,
} from "@/components/mentorship/chat-entries";
import {
  ProgramThreadList,
  ProgramThreadPane,
} from "@/components/program-threads";
import { useFollowLatest } from "@/hooks/use-follow-latest";
import { useMenteeMessages } from "@/hooks/use-mentee-messages";
import { useTopicLabel } from "@/hooks/use-option-label";
import type { MyAnnouncements } from "@/hooks/use-program-announcements";
import type { ProgramThreads } from "@/hooks/use-program-threads";
import type { RequestMessage } from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { DOCUMENT_UPLOAD_ACCEPT } from "@/lib/const";
import { withoutSlotLines } from "@/lib/mentor-availability-days";
import {
  ChatEntryKind,
  searchThreads,
  sharedFileOf,
  type ChatQuestion,
  type MentorshipThread,
} from "@/lib/mentorship-messages";
import { formatDayMonth, initials, relativeDayLabel } from "@/lib/utils";
import { AppArea } from "@/types/app-area";

const ACCENT = { strong: "#e86f22", soft: "#fdebdd" };

function timeLabel(value: string, locale: string) {
  const date = new Date(value);
  const now = new Date();
  if (date.toDateString() === now.toDateString())
    return date.toLocaleTimeString(locale, {
      hour: "2-digit",
      minute: "2-digit",
    });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) {
    return relativeDayLabel(-1, locale);
  }
  return formatDayMonth(date, locale);
}

function ConversationList({
  threads,
  activeKey,
  isLoading,
  onSelect,
  programThreads,
  announcements,
  onOpenProgramThread,
  onOpenAnnouncements,
}: {
  threads: MentorshipThread[];
  activeKey: string | null;
  isLoading: boolean;
  onSelect: (key: string) => void;
  programThreads: ProgramThreads;
  announcements: MyAnnouncements;
  onOpenProgramThread: (id: string) => void;
  onOpenAnnouncements: (programId: string) => void;
}) {
  const t = useTranslations("messagesPage");
  const locale = useLocale();
  const [search, setSearch] = useState("");
  const topicLabel = useTopicLabel();
  const shown = useMemo(
    () => searchThreads(threads, search, UserRole.Mentee, topicLabel),
    [threads, search, topicLabel],
  );

  return (
    <aside className="h-full min-h-0 overflow-y-auto border-r border-[#e4e7ea] bg-white">
      <div className="px-6 pb-3 pt-6">
        <label className="flex h-9 items-center gap-2 rounded-lg border border-[#e4e7ea] bg-[#f7f7f7] px-3.5">
          <Search className="size-4 text-[#666b75]" strokeWidth={1.6} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("search")}
            className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[#666b75]"
          />
        </label>
      </div>
      {isLoading ? (
        <p className="px-6 py-5 text-xs text-[#666b75]">{t("loading")}</p>
      ) : shown.length ? (
        <ul>
          {shown.map((thread) => {
            const last = thread.messages.at(-1);
            const selected = thread.key === activeKey;
            return (
              <li key={thread.key}>
                <button
                  type="button"
                  aria-current={selected ? "true" : undefined}
                  onClick={() => onSelect(thread.key)}
                  className={`flex h-[79px] w-full items-center gap-3 px-6 py-3.5 text-left ${selected ? "bg-[#fdebdd]" : "hover:bg-[#fafafa]"}`}
                >
                  <span
                    className={`grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-[#e86f22] ${selected ? "bg-[#ffdebf]" : "bg-[#f2f2f2]"}`}
                  >
                    {initials(thread.newest.mentorName) || "MN"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <strong className="truncate text-sm font-semibold text-[#1a1a1a]">
                        {thread.newest.mentorName}
                      </strong>
                      <time className="shrink-0 text-[11px] text-[#666b75]">
                        {timeLabel(thread.lastAt, locale)}
                      </time>
                    </span>
                    <span className="flex items-center gap-2">
                      <span
                        className={`min-w-0 flex-1 truncate text-xs ${selected ? "text-[#1a1a1a]" : "text-[#666b75]"}`}
                      >
                        {last ? withoutSlotLines(last.body) : t("noMessages")}
                      </span>
                      <UnreadBadge
                        count={thread.unreadCount}
                        color={ACCENT.strong}
                      />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-6 py-5 text-xs leading-5 text-[#666b75]">
          {threads.length ? t("noMatch") : t("locked")}
        </p>
      )}
      <ProgramThreadList
        threads={programThreads}
        accent={ACCENT}
        onSelect={onOpenProgramThread}
      />
      <AnnouncementThreadList
        threads={announcements.threads}
        activeProgramId={announcements.openProgramId}
        accent={ACCENT}
        onSelect={onOpenAnnouncements}
      />
    </aside>
  );
}

function MessageBubble({
  message,
  own,
  question,
  onAnswer,
}: {
  message: RequestMessage;
  own: boolean;
  question: ChatQuestion | null;
  onAnswer: (requestId: string) => void;
}) {
  const locale = useLocale();
  const file = sharedFileOf(message);
  return (
    <article className={`flex flex-col ${own ? "items-end" : "items-start"}`}>
      {question ? (
        <ChatQuestionHeader question={question} onAnswer={onAnswer} />
      ) : null}
      {file?.documentId ? (
        <SharedFileCard documentId={file.documentId} name={file.name} />
      ) : (
        <p
          className={`max-w-[520px] rounded-xl px-4 py-3 text-[13.5px] leading-[normal] ${own ? "bg-[#e86f22] text-white" : "bg-[#f7f7f7] text-[#1a1a1a]"}`}
        >
          {withoutSlotLines(message.body)}
        </p>
      )}
      <time className="mt-1 text-[11px] text-[#666b75]">
        {timeLabel(message.createdAt, locale)}
      </time>
    </article>
  );
}

function OpenChat({
  thread,
  messages,
}: {
  thread: MentorshipThread;
  messages: ReturnType<typeof useMenteeMessages>;
}) {
  const t = useTranslations("messagesPage");
  const tChat = useTranslations("generalChat");
  const fileInput = useRef<HTMLInputElement>(null);
  const composer = useRef<HTMLInputElement>(null);
  const answered = messages.answer.question;
  const newest = messages.entries.at(-1);
  const { ref: threadRef, onScroll: onThreadScroll } =
    useFollowLatest<HTMLDivElement>({
      threadKey: thread.key,
      newestId: newest?.id,
      newestIsOwn:
        newest?.kind === ChatEntryKind.Message &&
        newest.message.authorId === messages.viewerUserId,
    });

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-white">
      <header className="flex items-center justify-between gap-3 border-b border-[#e4e7ea] px-8 py-[17px]">
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold text-[#1a1a1a]">
            {thread.newest.mentorName}
          </h1>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-[13px] text-[#666b75]">{t("mentor")}</span>
            {messages.isActiveMentorship ? (
              <span className="rounded-full bg-[#fdebdd] px-2.5 py-1 text-[11px] font-medium text-[#e86f22]">
                {t("activeMentorship")}
              </span>
            ) : null}
          </div>
        </div>
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        {messages.canPlan ? (
          <button
            type="button"
            onClick={messages.openPlanning}
            className="shrink-0 rounded-full border border-[#e86f22] px-4 py-2 text-[13px] font-semibold text-[#e86f22] hover:bg-[#fdebdd]"
          >
            {tChat("planMeeting")}
          </button>
        ) : null}
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        <div
          ref={threadRef}
          onScroll={onThreadScroll}
          role="log"
          aria-label={t("thread")}
          tabIndex={0}
          className="flex-1 space-y-4 overflow-y-auto px-8 py-6"
        >
          {messages.entries.map((entry) =>
            entry.kind === ChatEntryKind.Event ? (
              <ChatEventLine key={entry.id} entry={entry} />
            ) : (
              <MessageBubble
                key={entry.id}
                message={entry.message}
                own={entry.message.authorId === messages.viewerUserId}
                question={entry.question}
                onAnswer={(requestId) => {
                  messages.answer.start(requestId);
                  composer.current?.focus();
                }}
              />
            ),
          )}
          {thread.messages.length ? null : (
            <p className="text-xs text-[#666b75]">{t("emptyThread")}</p>
          )}
        </div>
        {answered ? (
          <AnsweringNote
            question={answered}
            onCancel={messages.answer.cancel}
            className="border-t border-[#e4e7ea] px-8 pt-3"
          />
        ) : null}
        {messages.canWrite ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void messages.messageForm.sendReply();
            }}
            className={`flex items-center gap-3 px-8 ${answered ? "pb-6 pt-3" : "border-t border-[#e4e7ea] py-6"}`}
          >
            <div className="flex h-9 min-w-0 flex-1 items-center rounded-full bg-[#f7f7f7] px-4">
              <input
                ref={composer}
                value={messages.messageForm.reply}
                onChange={(event) =>
                  messages.messageForm.setReply(event.target.value)
                }
                placeholder={t("placeholder")}
                className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[#666b75]"
              />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={messages.fileUpload.isPending}
                aria-label={t("shareFile")}
                className="text-[#666b75] disabled:opacity-50"
              >
                <Paperclip className="size-[17px]" />
              </button>
              <input
                ref={fileInput}
                type="file"
                accept={DOCUMENT_UPLOAD_ACCEPT}
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) messages.fileUpload.mutate(file);
                  event.target.value = "";
                }}
              />
            </div>
            <button
              type="submit"
              disabled={
                !messages.messageForm.reply.trim() ||
                messages.messageForm.isSending
              }
              className="h-9 rounded-full bg-[#e86f22] px-[18px] text-[13px] font-semibold text-white disabled:opacity-50"
            >
              {t("send")}
            </button>
          </form>
        ) : (
          <p className="border-t border-[#e4e7ea] px-8 py-6 text-[13px] text-[#666b75]">
            {tChat("closedForMentee")}
          </p>
        )}
      </div>
      {messages.planning ? (
        <PlanWithMentorDialog
          mentorId={messages.planning.mentorId}
          previous={messages.planning.previous}
          onClose={messages.closePlanning}
        />
      ) : null}
    </section>
  );
}

function Conversation({
  messages,
}: {
  messages: ReturnType<typeof useMenteeMessages>;
}) {
  const t = useTranslations("messagesPage");
  if (messages.announcements.active)
    return (
      <AnnouncementPane
        thread={messages.announcements.active}
        accent={ACCENT}
        className="h-full"
      />
    );
  if (messages.programThreads.active)
    return (
      <ProgramThreadPane
        threads={messages.programThreads}
        accent={ACCENT}
        className="h-full"
      />
    );
  if (!messages.active)
    return (
      <section className="grid h-full place-items-center text-sm text-[#666b75]">
        {t("pick")}
      </section>
    );
  return <OpenChat thread={messages.active} messages={messages} />;
}

export function MenteeMessagesView() {
  const params = useSearchParams();
  const messages = useMenteeMessages(
    params.get("conversation"),
    params.get("request"),
  );
  return (
    <AppShell active={AppArea.Meetings} menteeHome>
      {messages.error ? (
        <p className="mx-auto mt-3 max-w-[1392px] rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {messages.error.message}
        </p>
      ) : null}
      <main className="mx-auto grid h-[calc(100vh-106px)] min-h-[620px] w-full max-w-[1440px] grid-cols-[360px_minmax(0,1fr)] overflow-hidden md:grid-rows-[minmax(0,1fr)] border-x border-[#e4e7ea] max-md:grid-cols-1">
        <ConversationList
          threads={messages.threads}
          activeKey={
            messages.programThreads.active || messages.announcements.active
              ? null
              : (messages.active?.key ?? null)
          }
          isLoading={messages.isLoading}
          onSelect={messages.select}
          programThreads={messages.programThreads}
          announcements={messages.announcements}
          onOpenProgramThread={messages.openProgramThread}
          onOpenAnnouncements={messages.openAnnouncements}
        />
        <Conversation messages={messages} />
      </main>
    </AppShell>
  );
}
