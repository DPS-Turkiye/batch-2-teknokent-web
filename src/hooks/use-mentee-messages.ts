"use client";

import { useSession } from "@/components/providers/session-provider";
import {
  useMarkRequestRead,
  useMentorshipRequests,
  useReplyForm,
  useRequestFileUpload,
} from "@/hooks/use-mentorship-requests";
import { useMentorshipThreads } from "@/hooks/use-mentorship-threads";
import { useMyAnnouncements } from "@/hooks/use-program-announcements";
import { useProgramThreads } from "@/hooks/use-program-threads";
import { UserRole } from "@/interfaces/session";

export function useMenteeMessages(linkedThreadId: string | null = null) {
  const { session } = useSession();
  const requestsQuery = useMentorshipRequests(UserRole.Mentee);
  const { active, activeThread, select, threads, topics } =
    useMentorshipThreads(requestsQuery.data, UserRole.Mentee);
  const programThreads = useProgramThreads(linkedThreadId);
  const announcements = useMyAnnouncements();
  const activeId = active?.id ?? null;
  const isOnScreen =
    programThreads.openId === null && announcements.openProgramId === null;
  useMarkRequestRead(isOnScreen ? active : null, UserRole.Mentee);

  return {
    active,
    activeId,
    activeThread,
    threads,
    topics,
    error: requestsQuery.error,
    fileUpload: useRequestFileUpload(activeId, UserRole.Mentee),
    isLoading: requestsQuery.isLoading,
    messageForm: useReplyForm(activeId),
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
    select: (id: string) => {
      programThreads.close();
      announcements.close();
      select(id);
    },
    viewerUserId: session?.userId ?? "",
  };
}
