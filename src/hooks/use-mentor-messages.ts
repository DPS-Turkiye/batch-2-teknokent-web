"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { useSession } from "@/components/providers/session-provider";
import { useMeetings } from "@/hooks/use-meetings";
import {
  useMentorMessageForm,
  useMentorshipRequests,
  useRequestFileUpload,
} from "@/hooks/use-mentorship-requests";
import { useMyAnnouncements } from "@/hooks/use-program-announcements";
import { useProgramThreads } from "@/hooks/use-program-threads";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { conversationMeetingLabel } from "@/lib/mentor-dashboard";
import {
  mentorshipRequestAllowsMessaging,
  pickRequestMeeting,
} from "@/lib/mentorship-workspace";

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
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
    setSelectedId(null);
    if (preferred) setPanelOpen(true);
  }
  if (syncedThreadLink !== linkedThreadId) {
    setSyncedThreadLink(linkedThreadId);
    if (linkedThreadId) setPanelOpen(true);
  }

  const conversations = useMemo<MentorshipRequest[]>(
    () =>
      (requestsQuery.data ?? []).filter((request) =>
        mentorshipRequestAllowsMessaging(request.status),
      ),
    [requestsQuery.data],
  );

  const activeId =
    (selectedId && conversations.some((item) => item.id === selectedId)
      ? selectedId
      : null) ??
    (preferred && conversations.some((item) => item.id === preferred)
      ? preferred
      : null) ??
    conversations[0]?.id ??
    null;

  const active = conversations.find((item) => item.id === activeId) ?? null;
  const messageForm = useMentorMessageForm(activeId);
  const fileUpload = useRequestFileUpload(activeId, UserRole.Mentor);
  const activeMeeting = active
    ? pickRequestMeeting(meetingsQuery.data ?? [], active)
    : null;

  return {
    active,
    activeId,
    activeMeeting,
    conversations,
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
      setSelectedId(id);
      setPanelOpen(true);
    },
    viewerUserId: session?.userId ?? "",
  };
}
