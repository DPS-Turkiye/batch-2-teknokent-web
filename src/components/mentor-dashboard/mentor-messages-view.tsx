"use client";

import { ChevronRight, Mail, Search, Upload } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";

import {
  AnnouncementPane,
  AnnouncementThreadList,
} from "@/components/announcements";
import { AppShell } from "@/components/hoc/app-shell";
import { MenteePictureLink } from "@/components/people/profile-picture-link";
import {
  ProgramThreadList,
  ProgramThreadPane,
} from "@/components/program-threads";
import { useMentorMessages } from "@/hooks/use-mentor-messages";
import type { MyAnnouncements } from "@/hooks/use-program-announcements";
import type { ProgramThreads } from "@/hooks/use-program-threads";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { DOCUMENT_UPLOAD_ACCEPT } from "@/lib/const";
import { withoutSlotLines } from "@/lib/mentor-availability-days";
import {
  awaitsMentorDecision,
  mentorRequestProposeHref,
  mentorRequestStartupHref,
} from "@/lib/mentorship-workspace";
import { initials } from "@/lib/utils";
import { AppArea } from "@/types/app-area";

const ACCENT = { strong: "#26a4ff", soft: "#f2f8fc" };

function participantOf(request: MentorshipRequest, fallback: string) {
  return request.requesterName ?? request.organizationName ?? fallback;
}

function contextOf(request: MentorshipRequest) {
  return [request.organizationName, request.supportArea]
    .filter(Boolean)
    .join(" · ");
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
  conversations,
  activeId,
  isLoading,
  onSelect,
  programThreads,
  announcements,
  onOpenProgramThread,
  onOpenAnnouncements,
}: {
  conversations: MentorshipRequest[];
  activeId: string | null;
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
  const shown = useMemo(
    () =>
      conversations.filter((request) =>
        [
          participantOf(request, fallback),
          contextOf(request),
          request.summary ?? "",
        ]
          .join(" ")
          .toLocaleLowerCase(locale)
          .includes(search.toLocaleLowerCase(locale)),
      ),
    [conversations, search, fallback, locale],
  );
  return (
    <aside className="overflow-hidden rounded-[12px] border border-[#e4e7ea] bg-white">
      <div className="h-[100px] px-4 pt-4">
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
      {isLoading ? (
        <p className="border-t border-[#eef0f3] p-4 text-xs text-[#858c96]">
          {t("loading")}
        </p>
      ) : shown.length === 0 ? (
        <p className="border-t border-[#eef0f3] p-4 text-xs text-[#858c96]">
          {conversations.length === 0 ? t("noConversations") : t("noMatch")}
        </p>
      ) : (
        <ul>
          {shown.map((request) => {
            const last = lastMessageOf(request);
            return (
              <li key={request.id} className="border-t border-[#eef0f3]">
                <button
                  onClick={() => onSelect(request.id)}
                  className={`flex h-[85px] w-full gap-3 px-4 py-3 text-left ${activeId === request.id ? "bg-[#f2f8fc]" : "hover:bg-[#fafbfc]"}`}
                >
                  <span
                    className={`grid size-[34px] shrink-0 place-items-center rounded-full text-[10px] font-medium ${activeId === request.id ? "bg-[#e7f5ff] text-[#26a4ff]" : "bg-[#f3f4f6] text-[#676e78]"}`}
                  >
                    {initials(participantOf(request, fallback)) || "MN"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between">
                      <b className="text-[13px] font-semibold">
                        {participantOf(request, fallback)}
                      </b>
                      {last ? (
                        <span className="text-[10px] text-[#858c96]">
                          {clockLabel(last.createdAt, locale)}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[10.5px] text-[#676e78]">
                      {contextOf(request)}
                    </span>
                    <span className="mt-1 block truncate text-[10.5px] text-[#858c96]">
                      {last ? withoutSlotLines(last.body) : t("noMessageYet")}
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
    </aside>
  );
}

function EmptyConversation() {
  const t = useTranslations("mentorMessages");
  return (
    <section className="grid min-h-[341px] place-items-center rounded-[12px] border border-[#e4e7ea] bg-white text-center">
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
  meetingLabel,
  viewerUserId,
  messageForm,
  onShareFile,
  isSharing,
}: {
  request: MentorshipRequest;
  meetingLabel: string | null;
  viewerUserId: string;
  messageForm: ReturnType<typeof useMentorMessages>["messageForm"];
  onShareFile: (file: File) => void;
  isSharing: boolean;
}) {
  const t = useTranslations("mentorMessages");
  const locale = useLocale();
  const participant = participantOf(request, t("menteeFallback"));
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <section className="overflow-hidden rounded-[12px] border border-[#e4e7ea] bg-white">
      <header className="flex h-[75px] items-center justify-between px-5">
        <div className="flex items-center gap-3">
          <MenteePictureLink
            userId={request.requesterName ? request.requesterId : null}
            organizationId={request.organizationId}
            name={participant}
          >
            <span className="grid size-[38px] place-items-center rounded-full bg-[#e7f5ff] text-[10px] font-medium text-[#26a4ff]">
              {initials(participant) || "MN"}
            </span>
          </MenteePictureLink>
          <div>
            <h2 className="text-[15px] font-semibold">{participant}</h2>
            <p className="mt-0.5 text-[11px] text-[#676e78]">
              {contextOf(request)}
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
          <ChevronRight className="size-[18px]" strokeWidth={1.5} />
        </div>
      </header>
      <div className="border-t border-[#eef0f3] px-5 pb-[18px] pt-[18px]">
        <div className="flex h-[62px] items-center justify-between rounded-lg bg-[#f2f8fc] px-4">
          <div>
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
            className="text-[12px] font-medium text-[#26a4ff]"
          >
            {t("openMentorship")}
          </Link>
        </div>
        <div className="mt-4 space-y-4">
          {request.messages.length === 0 ? (
            <p className="text-[12px] text-[#858c96]">{t("noMessages")}</p>
          ) : (
            request.messages.map((message) => {
              const own = message.authorId === viewerUserId;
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
                    <p>{withoutSlotLines(message.body)}</p>
                  </div>
                  <time className="mt-1 text-[9.5px] text-[#858c96]">
                    {clockLabel(message.createdAt, locale)}
                  </time>
                </article>
              );
            })
          )}
        </div>
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        {awaitsMentorDecision(request.status) ? (
          <p className="mt-4 rounded-lg bg-[#fff9f5] px-3.5 py-2.5 text-[11.5px] leading-[17px] text-[#a65a15]">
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
          className="mt-3 flex h-[63px] items-center rounded-lg border border-[#e4e7ea] px-3.5"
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

  return (
    <AppShell active={AppArea.Meetings} mentorHome>
      <main className="mx-auto w-full max-w-[1276px] px-6 pb-[72px] pt-3">
        <header>
          <h1 className="text-[28px] font-semibold leading-[42px]">
            {t("title")}
          </h1>
          <p className="mt-1 text-[13px] text-[#676e78]">{t("subtitle")}</p>
        </header>
        {messages.error ? (
          <p className="mt-5 rounded-lg border border-[#f2b78f] bg-[#fff9f5] p-4 text-xs text-[#a65a15]">
            {messages.error.message}
          </p>
        ) : null}
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[340px_minmax(0,868px)]">
          <ConversationList
            conversations={messages.conversations}
            activeId={
              messages.programThreads.active || messages.announcements.active
                ? null
                : messages.activeId
            }
            isLoading={messages.isLoading}
            onSelect={messages.select}
            programThreads={messages.programThreads}
            announcements={messages.announcements}
            onOpenProgramThread={messages.openProgramThread}
            onOpenAnnouncements={messages.openAnnouncements}
          />
          {messages.announcements.active ? (
            <AnnouncementPane
              thread={messages.announcements.active}
              accent={ACCENT}
              className="overflow-hidden rounded-[12px] border border-[#e4e7ea]"
            />
          ) : messages.programThreads.active ? (
            <ProgramThreadPane
              threads={messages.programThreads}
              accent={ACCENT}
              className="overflow-hidden rounded-[12px] border border-[#e4e7ea]"
            />
          ) : messages.active ? (
            <ActiveConversation
              request={messages.active}
              meetingLabel={meetingLabel}
              viewerUserId={messages.viewerUserId}
              messageForm={messages.messageForm}
              isSharing={messages.fileUpload.isPending}
              onShareFile={(file) => {
                messages.fileUpload.mutate(file);
              }}
            />
          ) : (
            <EmptyConversation />
          )}
        </div>
      </main>
    </AppShell>
  );
}
