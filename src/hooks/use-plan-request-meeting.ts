"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";

import { MEETINGS_QUERY_KEY } from "@/hooks/use-meetings";
import { useMentorMeetingDuration } from "@/hooks/use-mentor-meeting-duration";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { ToastTone } from "@/interfaces/toast";
import {
  logMentorshipMeeting,
  type LogMeetingPayload,
} from "@/lib/client/mentor-requests";
import {
  emptyPreferredSlot,
  upcomingPreferenceDays,
  type PreferredSlot,
} from "@/lib/mentor-availability-days";
import {
  planMeetingIssue,
  planMeetingPayload,
} from "@/lib/plan-request-meeting";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/** Shared prefix of every mentorship-request list, so the planned request leaves Talepler and shows in Aktif. */
const MENTORSHIP_REQUESTS_QUERY_PREFIX = ["mentorship-requests"] as const;

/**
 * Books the meeting for an accepted request that has none, from the mentor's request card. Such a request otherwise
 * waits in Talepler with nothing either side can do.
 */
export function usePlanRequestMeeting(onPlanned: () => void) {
  const t = useTranslations("mentorMentorships.planDialog");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const meetingDuration = useMentorMeetingDuration();
  const [request, setRequest] = useState<MentorshipRequest | null>(null);
  const [slot, setSlot] = useState<PreferredSlot>(emptyPreferredSlot);
  const [meetLink, setMeetLink] = useState("");
  const [transcribeRequested, setTranscribeRequested] = useState(false);
  // The moment the time was last checked: refreshed on every edit and on save, so a time that passes while the
  // dialog is open is reported instead of the save silently doing nothing.
  const [checkedAt, setCheckedAt] = useState(() => new Date());
  const openRequestId = useRef<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: { id: string; payload: LogMeetingPayload }) =>
      logMentorshipMeeting(input.id, input.payload),
    onSuccess: async (_meeting, input) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY }),
        queryClient.invalidateQueries({
          queryKey: MENTORSHIP_REQUESTS_QUERY_PREFIX,
        }),
      ]);
      showToast({ message: t("saved"), tone: ToastTone.Success });
      // Only the dialog this save came from closes and moves the mentor on.
      if (openRequestId.current !== input.id) return;
      openRequestId.current = null;
      setRequest(null);
      onPlanned();
    },
  });

  const issue = planMeetingIssue(slot, checkedAt);
  const dayOptions = useMemo(
    () => upcomingPreferenceDays(checkedAt, 14, locale),
    [checkedAt, locale],
  );

  function open(next: MentorshipRequest) {
    mutation.reset();
    setSlot(emptyPreferredSlot());
    setMeetLink("");
    setTranscribeRequested(false);
    setCheckedAt(new Date());
    openRequestId.current = next.id;
    setRequest(next);
  }

  function save() {
    if (!request) return;
    const now = new Date();
    setCheckedAt(now);
    const payload = planMeetingPayload(
      slot,
      meetLink,
      transcribeRequested,
      now,
      meetingDuration.minutes,
    );
    if (!payload) return;
    mutation.mutate({ id: request.id, payload });
  }

  return {
    request,
    open,
    /** Ignored while saving, so the dialog the save belongs to is the one it closes. */
    close: () => {
      if (mutation.isPending) return;
      openRequestId.current = null;
      setRequest(null);
    },
    dayOptions,
    slot,
    updateSlot: (patch: Partial<PreferredSlot>) => {
      setCheckedAt(new Date());
      setSlot((current) => ({ ...current, ...patch }));
    },
    meetLink,
    setMeetLink,
    transcribeRequested,
    setTranscribeRequested,
    /** The issue to show, once the mentor has started entering a time. */
    visibleIssue: slot.date || slot.time ? issue : null,
    // The meeting is booked at the mentor's own length, so saving waits until that length is known.
    canSave: issue === null && meetingDuration.ready && !mutation.isPending,
    isSaving: mutation.isPending,
    error: mutation.error ? errorMessage(mutation.error, t("failed")) : "",
    save,
  };
}

export type PlanRequestMeetingState = ReturnType<typeof usePlanRequestMeeting>;
