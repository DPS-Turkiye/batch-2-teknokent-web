"use client";

import { ArrowLeft, ChevronRight, Mail, Search, Upload } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";

import {
  AnnouncementPane,
  AnnouncementThreadList,
} from "@/components/announcements";
import { SharedFileCard } from "@/components/common/shared-file-card";
import { UnreadBadge } from "@/components/common/unread-badge";
import { AppShell } from "@/components/hoc/app-shell";
import { MenteePictureLink } from "@/components/people/profile-picture-link";
import {
  ProgramThreadList,
  ProgramThreadPane,
} from "@/components/program-threads";
import { RequestTopicTabs } from "@/components/request-topic-tabs";
import { useFollowLatest } from "@/hooks/use-follow-latest";
import { useMentorMessages } from "@/hooks/use-mentor-messages";
import { useTopicLabel } from "@/hooks/use-option-label";
import type { MyAnnouncements } from "@/hooks/use-program-announcements";
import type { ProgramThreads } from "@/hooks/use-program-threads";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { DOCUMENT_UPLOAD_ACCEPT } from "@/lib/const";
import { withoutSlotLines } from "@/lib/mentor-availability-days";
import {
  searchThreads,
  sharedFileOf,
  type MentorshipThread,
  type TopicTab,
} from "@/lib/mentorship-messages";
import {
  awaitsMentorDecision,
  mentorRequestProposeHref,
  mentorRequestStartupHref,
} from "@/lib/mentorship-workspace";
import { initials } from "@/lib/utils";
import { AppArea } from "@/types/app-area";

const ACCENT = { strong: "#26a4ff", soft: "#f2f8fc" };
const PANEL =
  "flex min-h-0 flex-col overflow-hidden rounded-[12px] border border-[#e4e7ea] bg-white";

/** Below `lg` the list and the open thread take turns; from `lg` both show. */
function phoneVisibility(visible: boolean) {
  return visible ? "" : "max-lg:hidden";
}

function participantOf(request: MentorshipRequest, fallback: string) {
  return request.requesterName ?? request.organizationName ?? fallback;
}

function teamOf(request: MentorshipRequest, fallback: string) {
  return request.organizationName ?? participantOf(request, fallback);
}

function joined(...parts: (string | null | undefined)[]) {
  return parts.filter(Boolean).join(" · ");
}

function lastMessageOf(request: MentorshipRequest) {
  return request.messages.length
    ? request.messages[request.messages.length - 1]
    : null;
}

function clockLabel(iso: string, locale: string) {
  return new Date(iso).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function ConversationList({
  threads,
  activeKey,
  openId,
  isLoading,
  onSelect,
  programThreads,
  announcements,
  onOpenProgramThread,
  onOpenAnnouncements,
  className,
}: {
  className: string;
  threads: MentorshipThread[];
  activeKey: string | null;
  openId: string | null;
  isLoading: boolean;
  onSelect: (id: string) => void;
  programThreads: ProgramThreads;
  announcements: MyAnnouncements;
  onOpenProgramThread: (id: string) => void;
  onOpenAnnouncements: (programId: string) => void;
}) {
  const t = useTranslations("mentorMessages");
  const locale = useLocale();
  const fallback = t("menteeFallback");
  const [search, setSearch] = useState("");
  const topicLabel = useTopicLabel();
  const shown = useMemo(
    () => searchThreads(threads, search, UserRole.Mentor, topicLabel, openId),
    [threads, search, topicLabel, openId],
  );
  return (
    <aside className={`${PANEL} ${className}`}>
      <div className="h-[100px] shrink-0 px-4 pt-4">
        <h2 className="text-[15px] font-semibold">{t("conversations")}</h2>
        <label className="mt-3 flex h-[37px] items-center gap-2 rounded-lg border border-[#e4e7ea] bg-[#f6f7f9] px-3">
          <Search className="size-[15px] text-[#676e78]" strokeWidth={1.6} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#858c96]"
            placeholder={t("search")}
          />
        </label>
      </div>
      <div
        role="region"
        aria-label={t("conversations")}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {isLoading ? (
          <p className="border-t border-[#eef0f3] p-4 text-xs text-[#858c96]">
            {t("loading")}
          </p>
        ) : shown.length === 0 ? (
          <p className="border-t border-[#eef0f3] p-4 text-xs text-[#858c96]">
            {threads.length === 0 ? t("noConversations") : t("noMatch")}
          </p>
        ) : (
          <ul>
            {shown.map(({ thread, topic: request, opensId }) => {
              const last = lastMessageOf(request);
              const selected = activeKey === thread.key;
              const team = teamOf(request, fallback);
              return (
                <li key={thread.key} className="border-t border-[#eef0f3]">
                  <button
                    type="button"
                    aria-current={selected ? "true" : undefined}
                    onClick={() => onSelect(opensId)}
                    className={`flex h-[85px] w-full gap-3 px-4 py-3 text-left ${selected ? "bg-[#f2f8fc]" : "hover:bg-[#fafbfc]"}`}
                  >
                    <span
                      className={`grid size-[34px] shrink-0 place-items-center rounded-full text-[10px] font-medium ${selected ? "bg-[#e7f5ff] text-[#26a4ff]" : "bg-[#f3f4f6] text-[#676e78]"}`}
                    >
                      {initials(team) || "MN"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex justify-between gap-2">
                        <b className="truncate text-[13px] font-semibold">
                          {team}
                        </b>
                        {last ? (
                          <span className="shrink-0 text-[10px] text-[#858c96]">
                            {clockLabel(last.createdAt, locale)}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-[#676e78]">
                        {joined(
                          request.organizationName && request.requesterName,
                          topicLabel(request.supportArea),
                        )}
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[10.5px] text-[#858c96]">
                          {last
                            ? withoutSlotLines(last.body)
                            : t("noMessageYet")}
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
      </div>
    </aside>
  );
}

// TEST UI: placeholder until the design team's screen; replace when it arrives.
function BackToList({ onBack }: { onBack: () => void }) {
  const t = useTranslations("mentorMessages");
  return (
    <button
      type="button"
      onClick={onBack}
      aria-label={t("backToList")}
      className="grid size-9 shrink-0 place-items-center rounded-full text-[#4a5059] hover:bg-[#f6f7f9] lg:hidden"
    >
      <ArrowLeft className="size-[18px]" strokeWidth={1.6} />
    </button>
  );
}

// TEST UI: placeholder until the design team's screen; replace when it arrives.
/** A program thread or announcements pane with the phone's way back to the list. */
function SidePane({
  onBack,
  className,
  children,
}: {
  onBack: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className={`${PANEL} ${className}`}>
      <div className="shrink-0 border-b border-[#eef0f3] px-3 py-2 lg:hidden">
        <BackToList onBack={onBack} />
      </div>
      {children}
    </div>
  );
}

function EmptyConversation({
  onBack,
  className,
}: {
  onBack: () => void;
  className: string;
}) {
  const t = useTranslations("mentorMessages");
  return (
    <section
      className={`relative grid min-h-0 place-items-center overflow-y-auto rounded-[12px] border border-[#e4e7ea] bg-white p-6 text-center ${className}`}
    >
      <div className="absolute left-3 top-3">
        <BackToList onBack={onBack} />
      </div>
      <div>
        <Mail className="mx-auto size-9" strokeWidth={1.3} />
        <h2 className="mt-3 text-base font-semibold">{t("pickTitle")}</h2>
        <p className="mx-auto mt-3 max-w-[360px] text-[12px] leading-5 text-[#676e78]">
          {t("pickBody")}
        </p>
      </div>
    </section>
  );
}

function ActiveConversation({
  request,
  topics,
  onSelectTopic,
  meetingLabel,
  viewerUserId,
  messageForm,
  onShareFile,
  isSharing,
  onBack,
  shownOnPhone,
  className,
}: {
  onBack: () => void;
  shownOnPhone: boolean;
  className: string;
  request: MentorshipRequest;
  topics: TopicTab[];
  onSelectTopic: (id: string) => void;
  meetingLabel: string | null;
  viewerUserId: string;
  messageForm: ReturnType<typeof useMentorMessages>["messageForm"];
  onShareFile: (file: File) => void;
  isSharing: boolean;
}) {
  const t = useTranslations("mentorMessages");
  const locale = useLocale();
  const topicLabel = useTopicLabel();
  const participant = participantOf(request, t("menteeFallback"));
  const fileInput = useRef<HTMLInputElement>(null);
  const newest = request.messages.at(-1);
  // A thread mounted hidden on a phone has no height yet, so coming into view counts as opening it.
  const { ref: threadRef, onScroll: onThreadScroll } =
    useFollowLatest<HTMLDivElement>({
      threadKey: `${request.id}:${String(shownOnPhone)}`,
      newestId: newest?.id,
      newestIsOwn: newest?.authorId === viewerUserId,
    });

  return (
    <section className={`${PANEL} ${className}`}>
      <header className="flex min-h-[75px] shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <BackToList onBack={onBack} />
          <MenteePictureLink
            userId={request.requesterName ? request.requesterId : null}
            organizationId={request.organizationId}
            name={participant}
          >
            <span className="grid size-[38px] place-items-center rounded-full bg-[#e7f5ff] text-[10px] font-medium text-[#26a4ff]">
              {initials(participant) || "MN"}
            </span>
          </MenteePictureLink>
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold">
              {participant}
            </h2>
            <p className="mt-0.5 truncate text-[11px] text-[#676e78]">
              {joined(
                request.organizationName,
                topicLabel(request.supportArea),
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInput.current?.click()}
            disabled={isSharing}
            className="rounded-full border border-[#d4d8dd] px-4 py-2.5 text-[12.5px] disabled:opacity-50"
          >
            {t("shareFile")}
          </button>
          <Link
            href="/mentor-dashboard/calendar"
            className="rounded-full border border-[#d4d8dd] px-4 py-2.5 text-[12.5px]"
          >
            {t("planMeeting")}
          </Link>
          <ChevronRight
            className="size-[18px] max-sm:hidden"
            strokeWidth={1.5}
          />
        </div>
      </header>
      <RequestTopicTabs
        topics={topics}
        accent={ACCENT}
        onSelect={onSelectTopic}
        className="px-3 sm:px-5"
      />
      <div className="shrink-0 border-t border-[#eef0f3] px-3 pt-[18px] sm:px-5">
        <div className="flex min-h-[62px] items-center justify-between gap-3 rounded-lg bg-[#f2f8fc] px-4 py-2">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase text-[#26a4ff]">
              {t("relatedMentorship", {
                name: request.organizationName ?? t("mentorshipFallback"),
              })}
            </p>
            <p className="mt-1 text-[12px] text-[#4a5059]">
              {meetingLabel ?? t("noMeeting")}
            </p>
          </div>
          <Link
            href={mentorRequestStartupHref(request.id)}
            className="shrink-0 text-[12px] font-medium text-[#26a4ff]"
          >
            {t("openMentorship")}
          </Link>
        </div>
      </div>
      <div
        ref={threadRef}
        onScroll={onThreadScroll}
        role="log"
        aria-label={t("thread")}
        tabIndex={0}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-5"
      >
        {request.messages.length === 0 ? (
          <p className="text-[12px] text-[#858c96]">{t("noMessages")}</p>
        ) : (
          request.messages.map((message) => {
            const own = message.authorId === viewerUserId;
            const file = sharedFileOf(message);
            return (
              <article
                key={message.id}
                className={`flex flex-col ${own ? "items-end" : "items-start"}`}
              >
                <div
                  className={`w-full max-w-[468px] rounded-xl px-3.5 py-3 text-[12px] leading-5 ${own ? "bg-[#f2f8fc]" : "border border-[#e4e7ea] bg-[#f6f7f9]"}`}
                >
                  <p
                    className={`mb-1 text-[10.5px] font-medium ${own ? "text-[#26a4ff]" : "text-[#858c96]"}`}
                  >
                    {message.authorName}
                  </p>
                  {file?.documentId ? (
                    <SharedFileCard
                      documentId={file.documentId}
                      name={file.name}
                    />
                  ) : (
                    <p>{withoutSlotLines(message.body)}</p>
                  )}
                </div>
                <time className="mt-1 text-[9.5px] text-[#858c96]">
                  {clockLabel(message.createdAt, locale)}
                </time>
              </article>
            );
          })
        )}
      </div>
      <div className="shrink-0 px-3 pb-[18px] sm:px-5">
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        {awaitsMentorDecision(request.status) ? (
          <p className="mb-3 rounded-lg bg-[#fff9f5] px-3.5 py-2.5 text-[11.5px] leading-[17px] text-[#a65a15]">
            {t("proposeHint")}{" "}
            <Link
              href={mentorRequestProposeHref(request.id)}
              className="font-medium underline"
            >
              {t("proposeLink")}
            </Link>
          </p>
        ) : null}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void messageForm.sendMessage();
          }}
          className="flex h-[63px] items-center rounded-lg border border-[#e4e7ea] px-3.5"
        >
          <input
            value={messageForm.message}
            onChange={(event) => messageForm.setMessage(event.target.value)}
            className="min-w-0 flex-1 text-[12px] outline-none placeholder:text-[#858c96]"
            placeholder={t("placeholder")}
          />
          <input
            ref={fileInput}
            type="file"
            accept={DOCUMENT_UPLOAD_ACCEPT}
            className="hidden"
            aria-label={t("pickFile")}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onShareFile(file);
              event.target.value = "";
            }}
          />
          <Upload className="mr-3 size-[18px]" strokeWidth={1.5} />
          <button
            type="submit"
            disabled={messageForm.isSending || !messageForm.message.trim()}
            className="rounded-full bg-[#26a4ff] px-4 py-2.5 text-[12.5px] text-white disabled:bg-[#c9cdd2]"
          >
            {t("send")}
          </button>
        </form>
      </div>
    </section>
  );
}

export function MentorMessagesView() {
  const t = useTranslations("mentorMessages");
  const params = useSearchParams();
  const preferredRequestId = params.get("request") ?? params.get("id");
  const messages = useMentorMessages(
    preferredRequestId,
    params.get("conversation"),
  );
  const meetingLabel = messages.meetingLabel;
  const listVisibility = phoneVisibility(!messages.panelOpen);
  const panelVisibility = phoneVisibility(messages.panelOpen);

  return (
    <AppShell active={AppArea.Meetings} mentorHome>
      {/* 106px is the mentor header; the panel fills the rest so the composer stays on screen. */}
      <div className="mx-auto flex h-[calc(100dvh-106px)] min-h-[600px] w-full max-w-[1276px] flex-col px-4 pb-6 pt-3 sm:px-6">
        <header className={`shrink-0 ${listVisibility}`}>
          <h1 className="text-[28px] font-semibold leading-[42px]">
            {t("title")}
          </h1>
          <p className="mt-1 text-[13px] text-[#676e78]">{t("subtitle")}</p>
        </header>
        {messages.error ? (
          <p className="mt-5 shrink-0 rounded-lg border border-[#f2b78f] bg-[#fff9f5] p-4 text-xs text-[#a65a15]">
            {messages.error.message}
          </p>
        ) : null}
        <div className="mt-5 grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-5 max-lg:mt-3 lg:grid-cols-[340px_minmax(0,868px)]">
          <ConversationList
            className={listVisibility}
            threads={messages.threads}
            activeKey={
              messages.programThreads.active || messages.announcements.active
                ? null
                : (messages.activeThread?.key ?? null)
            }
            openId={messages.activeId}
            isLoading={messages.isLoading}
            onSelect={messages.select}
            programThreads={messages.programThreads}
            announcements={messages.announcements}
            onOpenProgramThread={messages.openProgramThread}
            onOpenAnnouncements={messages.openAnnouncements}
          />
          {messages.announcements.active ? (
            <SidePane onBack={messages.backToList} className={panelVisibility}>
              <AnnouncementPane
                thread={messages.announcements.active}
                accent={ACCENT}
                className="flex-1"
              />
            </SidePane>
          ) : messages.programThreads.active ? (
            <SidePane onBack={messages.backToList} className={panelVisibility}>
              <ProgramThreadPane
                threads={messages.programThreads}
                accent={ACCENT}
                className="flex-1"
              />
            </SidePane>
          ) : messages.active ? (
            <ActiveConversation
              className={panelVisibility}
              onBack={messages.backToList}
              shownOnPhone={messages.panelOpen}
              request={messages.active}
              topics={messages.topics}
              onSelectTopic={messages.select}
              meetingLabel={meetingLabel}
              viewerUserId={messages.viewerUserId}
              messageForm={messages.messageForm}
              isSharing={messages.fileUpload.isPending}
              onShareFile={(file) => {
                messages.fileUpload.mutate(file);
              }}
            />
          ) : (
            <EmptyConversation
              onBack={messages.backToList}
              className={panelVisibility}
            />
          )}
        </div>
      </div>
    </AppShell>
  );
}
