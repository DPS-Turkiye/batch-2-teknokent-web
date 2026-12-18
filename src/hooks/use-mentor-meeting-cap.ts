"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { useSession } from "@/components/providers/session-provider";
import type {
  MeetingCapPeriod,
  MentorMeetingCap,
  MentorMeetingCapPayload,
} from "@/interfaces/mentor";
import { UserRole } from "@/interfaces/session";
import { ToastTone } from "@/interfaces/toast";
import { getMeetingCap, updateMeetingCap } from "@/lib/client/mentor-profile";
import {
  meetingCapChanged,
  meetingCapDraft,
  meetingCapPayload,
  steppedMeetingCap,
  type MeetingCapDraft,
} from "@/lib/mentor-meeting-cap";
import { useToast } from "@/stores/toast-store";

export const MENTOR_MEETING_CAP_QUERY_KEY = ["mentor-meeting-cap"] as const;

/**
 * The signed-in mentor's cap on meetings a week or a month, edited as a form and saved on demand; `cap` stays null
 * for everyone else.
 */
export function useMentorMeetingCap() {
  const t = useTranslations("mentorMeetingCap");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { session } = useSession();
  const isMentor = session?.role === UserRole.Mentor;
  // Null until the mentor changes something: the form follows what is saved until then.
  const [edited, setEdited] = useState<MeetingCapDraft | null>(null);

  const query = useQuery({
    queryKey: MENTOR_MEETING_CAP_QUERY_KEY,
    queryFn: getMeetingCap,
    enabled: isMentor,
  });
  const save = useMutation({
    mutationFn: (payload: MentorMeetingCapPayload) => updateMeetingCap(payload),
    onSuccess: (saved, sent) => {
      queryClient.setQueryData(MENTOR_MEETING_CAP_QUERY_KEY, saved);
      // An edit made while the save was on its way is kept; only the draft that was sent goes back to following.
      setEdited((current) =>
        current !== null && meetingCapChanged(current, { ...sent, used: 0 })
          ? current
          : null,
      );
      showToast({ message: t("saved"), tone: ToastTone.Success });
    },
  });

  // The cache has no user in its key, so someone else signing in after a mentor must not read it.
  const cap: MentorMeetingCap | null = isMentor ? (query.data ?? null) : null;
  const draft = edited ?? meetingCapDraft(cap);
  const payload = meetingCapPayload(draft);
  const change = (next: Partial<MeetingCapDraft>) => {
    if (save.isError) save.reset();
    setEdited({ ...draft, ...next });
  };

  return {
    cap,
    // How full the current period is, while a cap is saved.
    usage:
      cap?.limit != null && cap.period != null
        ? { period: cap.period, used: cap.used, limit: cap.limit }
        : null,
    loadFailed: Boolean(query.error),
    draft,
    invalid: payload === null,
    changed: cap !== null && meetingCapChanged(draft, cap),
    isSaving: save.isPending,
    saveFailed: Boolean(save.error),
    toggle: () => change({ on: !draft.on }),
    setLimit: (limit: string) => change({ limit }),
    stepLimit: (direction: 1 | -1) =>
      change({ limit: steppedMeetingCap(draft.limit, direction) }),
    setPeriod: (period: MeetingCapPeriod) => change({ period }),
    save: () => {
      if (payload !== null && !save.isPending) save.mutate(payload);
    },
  };
}
