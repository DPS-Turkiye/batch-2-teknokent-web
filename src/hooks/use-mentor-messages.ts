"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { useSession } from "@/components/providers/session-provider";
import { useMeetings } from "@/hooks/use-meetings";
import {
  useMarkRequestRead,
  useMentorMessageForm,
  useMentorshipRequests,
  useRequestFileUpload,
} from "@/hooks/use-mentorship-requests";
import { useMentorshipThreads } from "@/hooks/use-mentorship-threads";
import { useMyAnnouncements } from "@/hooks/use-program-announcements";
import { useProgramThreads } from "@/hooks/use-program-threads";
import { UserRole } from "@/interfaces/session";
import { conversationMeetingLabel } from "@/lib/mentor-dashboard";
import { pickRequestMeeting } from "@/lib/mentorship-workspace";
import { isAtLeastWide } from "@/lib/viewport";

/** Tailwind's `lg`, from which the list and the open chat show side by side. */
const SIDE_BY_SIDE_PX = 1024;

export function useMentorMessages(
  preferredRequestId?: string | null,
  linkedThreadId: string | null = null,
) {
  const t = useTranslations("mentorHome");
  const locale = useLocale();
  const { session } = useSession();
  const requestsQuery = useMentorshipRequests(UserRole.Mentor);
  const meetingsQuery = useMeetings();
  const preferred = preferredRequestId ?? null;
  const { active, activeThread, select, threads, topics } =
    useMentorshipThreads(requestsQuery.data, UserRole.Mentor, preferred);
  const programThreads = useProgramThreads(linkedThreadId);
  const announcements = useMyAnnouncements();
  const [syncedPreferred, setSyncedPreferred] = useState(preferred);
  // Below the desktop breakpoint the list and the open thread take turns on
  // screen; a link that names a thread opens straight into it.
  const [panelOpen, setPanelOpen] = useState(
    Boolean(preferred ?? linkedThreadId),
  );

  const [syncedThreadLink, setSyncedThreadLink] = useState(linkedThreadId);

  if (syncedPreferred !== preferred) {
    setSyncedPreferred(preferred);
    if (preferred) setPanelOpen(true);
  }
  if (syncedThreadLink !== linkedThreadId) {
    setSyncedThreadLink(linkedThreadId);
    if (linkedThreadId) setPanelOpen(true);
  }

  const activeId = active?.id ?? null;
  const isOnScreen =
    programThreads.openId === null &&
    announcements.openProgramId === null &&
    (panelOpen || isAtLeastWide(SIDE_BY_SIDE_PX));
  useMarkRequestRead(isOnScreen ? active : null, UserRole.Mentor);
  const messageForm = useMentorMessageForm(activeId);
  const fileUpload = useRequestFileUpload(activeId, UserRole.Mentor);
  const activeMeeting = active
    ? pickRequestMeeting(meetingsQuery.data ?? [], active)
    : null;

  return {
    active,
    activeId,
    activeMeeting,
    activeThread,
    threads,
    topics,
    error: requestsQuery.error,
    fileUpload,
    isLoading: requestsQuery.isLoading,
    meetingLabel: conversationMeetingLabel(activeMeeting, { t, locale }),
    messageForm,
    programThreads,
    announcements,
    panelOpen,
    backToList: () => setPanelOpen(false),
    openProgramThread: (id: string) => {
      announcements.close();
      programThreads.open(id);
      setPanelOpen(true);
    },
    openAnnouncements: (programId: string) => {
      programThreads.close();
      announcements.open(programId);
      setPanelOpen(true);
    },
    select: (id: string) => {
      programThreads.close();
      announcements.close();
      select(id);
      setPanelOpen(true);
    },
    viewerUserId: session?.userId ?? "",
  };
}
