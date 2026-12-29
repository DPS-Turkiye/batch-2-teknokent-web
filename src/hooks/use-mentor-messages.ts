"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { useSession } from "@/components/providers/session-provider";
import { useMeetings } from "@/hooks/use-meetings";
import {
  useMarkChatRead,
  useMentorMessageForm,
  useMentorshipRequests,
  useRequestFileUpload,
} from "@/hooks/use-mentorship-requests";
import { useMentorshipThreads } from "@/hooks/use-mentorship-threads";
import { useMyAnnouncements } from "@/hooks/use-program-announcements";
import { useProgramThreads } from "@/hooks/use-program-threads";
import { UserRole } from "@/interfaces/session";
import { conversationMeetingLabel } from "@/lib/mentor-dashboard";
import {
  activeMentorship,
  canPlanMeeting,
  chatEntries,
  messagingRequest,
  planningRequest,
  threadMeeting,
} from "@/lib/mentorship-messages";
import { awaitsMentorDecision } from "@/lib/mentorship-workspace";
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
  const viewerUserId = session?.userId ?? "";
  const requestsQuery = useMentorshipRequests(UserRole.Mentor);
  const meetingsQuery = useMeetings();
  const preferred = preferredRequestId ?? null;
  const { active, select, threads } = useMentorshipThreads(
    requestsQuery.data,
    UserRole.Mentor,
    viewerUserId,
    preferred,
  );
  const [isPlanning, setIsPlanning] = useState(false);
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

  const writesTo = active ? messagingRequest(active) : null;
  const plansOn = active ? planningRequest(active) : null;
  const writesToId = writesTo?.id ?? null;
  const isOnScreen =
    programThreads.openId === null &&
    announcements.openProgramId === null &&
    (panelOpen || isAtLeastWide(SIDE_BY_SIDE_PX));
  useMarkChatRead(isOnScreen ? active : null, UserRole.Mentor);
  const messageForm = useMentorMessageForm(writesToId, active?.key ?? null);
  const fileUpload = useRequestFileUpload(writesToId, UserRole.Mentor);
  const meetings = meetingsQuery.data ?? [];
  const activeMeeting = active ? threadMeeting(meetings, active) : null;

  return {
    active,
    activeMeeting,
    /** What "Mentorluk detayına git" opens: the mentorship going on, or else the request the chat goes on with. */
    detailRequest: active
      ? (activeMentorship(active) ?? writesTo ?? active.newest)
      : null,
    /** The newest request still waiting for the mentor, who may propose another time for it. */
    awaitingRequest:
      active?.requests.findLast((request) =>
        awaitsMentorDecision(request.status),
      ) ?? null,
    // The mentor plans with people they can write to; one they only refused has to ask again first.
    canPlan:
      active !== null &&
      plansOn !== null &&
      canPlanMeeting(meetingsQuery.data, active),
    canWrite: writesTo !== null,
    entries: active ? chatEntries(active, UserRole.Mentor) : [],
    planningRequest: isPlanning ? plansOn : null,
    openPlanning: () => setIsPlanning(true),
    closePlanning: () => setIsPlanning(false),
    threads,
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
    select: (key: string) => {
      programThreads.close();
      announcements.close();
      select(key);
      setPanelOpen(true);
    },
    viewerUserId,
  };
}
