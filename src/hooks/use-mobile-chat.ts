"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { useSession } from "@/components/providers/session-provider";
import { useChatAnswer } from "@/hooks/use-chat-answer";
import { COORDINATOR_CONVERSATIONS_QUERY_KEY } from "@/hooks/use-coordinator-messages";
import { useMeetings } from "@/hooks/use-meetings";
import {
  mentorshipRequestsQueryKey,
  useMarkChatRead,
  useRequestFileUpload,
} from "@/hooks/use-mentorship-requests";
import { messagingRoleFor } from "@/hooks/use-mobile-messages";
import { useMobileTexts } from "@/hooks/use-mobile-texts";
import { ANNOUNCEMENTS_QUERY_KEY } from "@/hooks/use-program-announcements";
import { PROGRAMS_QUERY_KEY } from "@/hooks/use-programs";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { MobileConversationKind } from "@/interfaces/mobile";
import { UserRole } from "@/interfaces/session";
import {
  getCoordinatorConversations,
  getCoordinatorMessages,
  sendCoordinatorMessage,
} from "@/lib/client/coordinator-conversations";
import {
  getMentorRequests,
  postMentorMessage,
  replyToMentorRequest,
} from "@/lib/client/mentor-requests";
import { getMyAnnouncements } from "@/lib/client/program-announcements";
import { getPrograms } from "@/lib/client/programs";
import {
  canPlanMeeting,
  lastWrittenRequest,
  mentorshipThreads,
  messagingRequest,
  planningRequest,
  threadMeeting,
  threadWithRequest,
} from "@/lib/mentorship-messages";
import { isMeetingEnded } from "@/lib/mentorship-workspace";
import { MOBILE_CALENDAR, MOBILE_MESSAGES } from "@/lib/mobile";
import { programNameFor } from "@/lib/mobile-mentor-home";
import {
  announcementChatItems,
  mentorshipChatItems,
  mentorshipChatSubtitle,
  mentorshipConversation,
  nextMeetingStrip,
  programChatItems,
} from "@/lib/mobile-messages";
import { POLL_INTERVAL, polling } from "@/lib/poll";
import {
  announcementThreads,
  audienceSummary,
} from "@/lib/program-announcements";
import { initials } from "@/lib/utils";

export const MAX_CHAT_MESSAGE_LENGTH = 4000;

export function useMobileChat(kind: MobileConversationKind, id: string) {
  const queryClient = useQueryClient();
  const { session } = useSession();
  const texts = useMobileTexts();
  const { t, locale } = texts;
  const tChat = useTranslations("generalChat");
  const tAnnouncements = useTranslations("announcements");
  const role = messagingRoleFor(session?.role);
  const viewerId = session?.userId ?? "";
  const isMentorship = kind === MobileConversationKind.Mentorship;
  const isProgram = kind === MobileConversationKind.Program;
  const isAnnouncement = kind === MobileConversationKind.Announcement;
  const [draft, setDraft] = useState("");

  const [isPlanning, setIsPlanning] = useState(false);

  // The list Mesajlar shows: the chat holds every request with this person, not just the linked one.
  const requests = useQuery({
    queryKey: mentorshipRequestsQueryKey(role),
    queryFn: () => getMentorRequests(role),
    enabled: isMentorship,
    ...polling(POLL_INTERVAL.chat),
  });
  const thread = useMemo(
    () =>
      isMentorship
        ? threadWithRequest(
            mentorshipThreads(requests.data ?? [], role, viewerId),
            id,
          )
        : null,
    [isMentorship, requests.data, role, viewerId, id],
  );
  const answer = useChatAnswer(thread);
  const writesTo = thread ? messagingRequest(thread) : null;
  const plansOn = thread ? planningRequest(thread) : null;
  const programs = useQuery({
    queryKey: COORDINATOR_CONVERSATIONS_QUERY_KEY,
    queryFn: () => getCoordinatorConversations(),
    enabled: isProgram,
    ...polling(POLL_INTERVAL.chat),
  });
  const programMessages = useQuery({
    queryKey: [...COORDINATOR_CONVERSATIONS_QUERY_KEY, "messages", id],
    queryFn: () => getCoordinatorMessages(id),
    enabled: isProgram,
    ...polling(POLL_INTERVAL.chat),
  });
  // A Duyurular thread's id is its program's id; the phone reads the same list Mesajlar shows.
  const announcements = useQuery({
    queryKey: [...ANNOUNCEMENTS_QUERY_KEY, "mine"],
    queryFn: getMyAnnouncements,
    enabled: isAnnouncement,
    ...polling(POLL_INTERVAL.chat),
  });
  const announcementThread =
    announcementThreads(announcements.data ?? []).find(
      (thread) => thread.programId === id,
    ) ?? null;
  // Only names the startup's program in a mentor's header; a failure just leaves it out.
  const startupPrograms = useQuery({
    queryKey: PROGRAMS_QUERY_KEY,
    queryFn: getPrograms,
    enabled: isMentorship && role === UserRole.Mentor,
    retry: false,
  });
  const meetings = useMeetings();
  const upload = useRequestFileUpload(writesTo?.id ?? null, role);

  const refreshLists = () => {
    void queryClient.invalidateQueries({
      queryKey: mentorshipRequestsQueryKey(role),
    });
    void queryClient.invalidateQueries({
      queryKey: COORDINATOR_CONVERSATIONS_QUERY_KEY,
    });
  };

  useMarkChatRead(thread, role);

  // Opening a program thread marks it read on the server; the list only needs refreshing.
  const program = programs.data?.find((item) => item.id === id) ?? null;
  const programUnread = program?.unread ?? false;
  useEffect(() => {
    if (programMessages.dataUpdatedAt && programUnread) {
      void queryClient.invalidateQueries({
        queryKey: COORDINATOR_CONVERSATIONS_QUERY_KEY,
      });
    }
  }, [programMessages.dataUpdatedAt, programUnread, queryClient]);

  const send = useMutation({
    mutationFn: async ({
      body,
      answered,
    }: {
      body: string;
      answered: string | null;
    }) => {
      if (!isMentorship) {
        await sendCoordinatorMessage(id, body);
        return;
      }
      const target = answered ?? writesTo?.id;
      if (!target) return;
      const message = { id: target, message: body };
      const updated =
        role === UserRole.Mentor
          ? await postMentorMessage(message)
          : await replyToMentorRequest({
              ...message,
              answersQuestion: answered !== null,
            });
      queryClient.setQueryData<MentorshipRequest[]>(
        mentorshipRequestsQueryKey(role),
        (list) =>
          list?.map((request) =>
            request.id === updated.id ? updated : request,
          ),
      );
    },
    onSuccess: (_result, { answered }) => {
      setDraft("");
      if (answered) answer.finish(answered);
      if (!isMentorship) {
        void queryClient.invalidateQueries({
          queryKey: [...COORDINATOR_CONVERSATIONS_QUERY_KEY, "messages", id],
        });
      }
      refreshLists();
    },
  });

  const header = useMemo(() => {
    if (thread) {
      const conversation = mentorshipConversation(thread, role, texts);
      const programName = conversation.isStartup
        ? programNameFor(
            startupPrograms.data ?? [],
            thread.newest.organizationId,
            viewerId,
          )
        : null;
      return {
        name: conversation.name,
        initials: conversation.initials,
        isStartup: conversation.isStartup,
        subtitle: mentorshipChatSubtitle(conversation, programName),
      };
    }
    if (isAnnouncement && announcementThread) {
      const latest = announcementThread.latest;
      return {
        name: t("messages.announcementThread", {
          program: announcementThread.programName,
        }),
        initials: initials(announcementThread.programName),
        isStartup: false,
        subtitle: latest
          ? audienceSummary(latest, tAnnouncements)
          : tAnnouncements("none"),
      };
    }
    if (isProgram && program) {
      const name = program.programName ?? t("messages.programTag");
      return {
        name,
        initials: initials(name),
        isStartup: false,
        // No running coordinator: say nothing rather than "Koordinatör · null".
        subtitle: program.coordinatorName
          ? t("messages.coordinatorSubtitle", {
              name: program.coordinatorName,
            })
          : "",
      };
    }
    return null;
  }, [
    isProgram,
    isAnnouncement,
    announcementThread,
    thread,
    program,
    role,
    startupPrograms.data,
    viewerId,
    texts,
    t,
    tAnnouncements,
  ]);

  const items = useMemo(() => {
    if (isAnnouncement) {
      return announcementThread
        ? announcementChatItems(announcementThread, locale)
        : [];
    }
    if (isMentorship) {
      return thread ? mentorshipChatItems(thread, role, viewerId, locale) : [];
    }
    return programChatItems(
      programMessages.data ?? [],
      program?.otherSideReadAt,
      locale,
    );
  }, [
    isAnnouncement,
    announcementThread,
    isMentorship,
    thread,
    role,
    viewerId,
    programMessages.data,
    program?.otherSideReadAt,
    locale,
  ]);

  const meeting = thread ? threadMeeting(meetings.data ?? [], thread) : null;
  const strip =
    meeting && !isMeetingEnded(meeting)
      ? {
          label: nextMeetingStrip(meeting, texts),
          href: `${MOBILE_CALENDAR}?meeting=${encodeURIComponent(meeting.id)}`,
        }
      : null;

  const isLoading = isAnnouncement
    ? announcements.isLoading
    : isMentorship
      ? requests.isLoading
      : programs.isLoading || programMessages.isLoading;
  const isError = isAnnouncement
    ? Boolean(announcements.error)
    : isMentorship
      ? Boolean(requests.error)
      : Boolean(programMessages.error);

  const submit = () => {
    const body = draft.trim();
    if (!body || send.isPending) return;
    send.mutate({ body, answered: answer.question?.requestId ?? null });
  };

  return {
    backHref: MOBILE_MESSAGES,
    canAttach: isMentorship,
    // No thread yet (loading, failed or not found): say nothing rather than flash "closed".
    closedNote: !header
      ? null
      : isAnnouncement
        ? t("chat.announcementsReadOnly")
        : role === UserRole.Mentor
          ? tChat("closedForMentor")
          : tChat("closedForMentee"),
    canSend: isProgram || writesTo !== null,
    answer,
    canAnswer: role === UserRole.Mentee,
    // As on the desktop: a mentor plans with people they can write to.
    canPlan:
      thread !== null &&
      (role === UserRole.Mentee || plansOn !== null) &&
      canPlanMeeting(meetings.data, thread),
    openPlanning: () => setIsPlanning(true),
    closePlanning: () => setIsPlanning(false),
    planWithMentee: isPlanning && role === UserRole.Mentor ? plansOn : null,
    planWithMentor:
      isPlanning && thread && role === UserRole.Mentee
        ? { mentorId: thread.key, previous: lastWrittenRequest(thread) }
        : null,
    attach: (file: File) => upload.mutate(file),
    draft,
    header,
    isError,
    isLoading,
    isSending: send.isPending,
    isUploading: upload.isPending,
    items,
    notFound: !isLoading && !isError && !header,
    retry: () => {
      void requests.refetch();
      void programMessages.refetch();
      void announcements.refetch();
    },
    sendError: send.error !== null || upload.error !== null,
    setDraft,
    strip,
    submit,
  };
}
