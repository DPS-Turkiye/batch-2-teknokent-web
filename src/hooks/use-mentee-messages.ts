"use client";

import { useState } from "react";

import { useSession } from "@/components/providers/session-provider";
import { useChatAnswer } from "@/hooks/use-chat-answer";
import { useMeetings } from "@/hooks/use-meetings";
import {
  useMarkChatRead,
  useMentorshipRequests,
  useReplyForm,
  useRequestFileUpload,
} from "@/hooks/use-mentorship-requests";
import { useMentorshipThreads } from "@/hooks/use-mentorship-threads";
import { useMyAnnouncements } from "@/hooks/use-program-announcements";
import { useProgramThreads } from "@/hooks/use-program-threads";
import { UserRole } from "@/interfaces/session";
import {
  activeMentorship,
  canPlanMeeting,
  chatEntries,
  lastWrittenRequest,
  messagingRequest,
} from "@/lib/mentorship-messages";

export function useMenteeMessages(
  linkedThreadId: string | null = null,
  linkedRequestId: string | null = null,
) {
  const { session } = useSession();
  const viewerUserId = session?.userId ?? "";
  const requestsQuery = useMentorshipRequests(UserRole.Mentee);
  const meetingsQuery = useMeetings();
  const { active, select, threads } = useMentorshipThreads(
    requestsQuery.data,
    UserRole.Mentee,
    viewerUserId,
    linkedRequestId,
  );
  const programThreads = useProgramThreads(linkedThreadId);
  const announcements = useMyAnnouncements();
  const answer = useChatAnswer(active);
  const [isPlanning, setIsPlanning] = useState(false);
  const writesTo = active ? messagingRequest(active) : null;
  const messageForm = useReplyForm(
    answer.question?.requestId ?? writesTo?.id ?? null,
    answer.question !== null,
    active?.key ?? null,
  );
  const isOnScreen =
    programThreads.openId === null && announcements.openProgramId === null;
  useMarkChatRead(isOnScreen ? active : null, UserRole.Mentee);

  return {
    active,
    answer,
    canPlan: active !== null && canPlanMeeting(meetingsQuery.data, active),
    canWrite: writesTo !== null,
    entries: active ? chatEntries(active, UserRole.Mentee) : [],
    isActiveMentorship: active !== null && activeMentorship(active) !== null,
    threads,
    error: requestsQuery.error,
    fileUpload: useRequestFileUpload(writesTo?.id ?? null, UserRole.Mentee),
    isLoading: requestsQuery.isLoading,
    messageForm: {
      ...messageForm,
      sendReply: async () => {
        const answered = answer.question?.requestId;
        await messageForm.sendReply();
        if (answered) answer.finish(answered);
      },
    },
    planning:
      isPlanning && active
        ? { mentorId: active.key, previous: lastWrittenRequest(active) }
        : null,
    openPlanning: () => setIsPlanning(true),
    closePlanning: () => setIsPlanning(false),
    programThreads,
    announcements,
    openProgramThread: (id: string) => {
      announcements.close();
      programThreads.open(id);
    },
    openAnnouncements: (programId: string) => {
      programThreads.close();
      announcements.open(programId);
    },
    select: (key: string) => {
      programThreads.close();
      announcements.close();
      select(key);
    },
    viewerUserId,
  };
}
