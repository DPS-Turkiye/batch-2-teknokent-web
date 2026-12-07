"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { MEETINGS_QUERY_KEY } from "@/hooks/use-meetings";
import type { MeetingCancelCategory, MeetingItem } from "@/interfaces/meeting";
import { ToastTone } from "@/interfaces/toast";
import { cancelMeeting } from "@/lib/client/meetings";
import {
  cancelMeetingPayload,
  MEETING_CANCEL_NOTE_MAX,
} from "@/lib/meeting-cancel";
import { useToast } from "@/stores/toast-store";

/**
 * The cancel form for one meeting: the required category, the optional note, and the call. Every view that shows
 * the meeting is refreshed afterwards, since the slot is free again and the request may need a new meeting.
 */
export function useCancelMeeting(
  meetingId: string,
  onCancelled?: (meeting: MeetingItem) => void,
  ready = true,
) {
  const queryClient = useQueryClient();
  const t = useTranslations("meetingCancel");
  const { showToast } = useToast();
  const [category, setCategory] = useState<MeetingCancelCategory | null>(null);
  const [note, setNote] = useState("");
  const payload = cancelMeetingPayload(category, note);

  const mutation = useMutation({
    mutationFn: () => {
      if (!payload) throw new Error("A cancel category is required.");
      return cancelMeeting(meetingId, payload);
    },
    onSuccess: (meeting) => {
      void queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["meeting-room"] });
      void queryClient.invalidateQueries({ queryKey: ["mentorship-requests"] });
      // The form closes with the cancel, so the toast is what says it went through.
      showToast({ message: t("done"), tone: ToastTone.Success });
      onCancelled?.(meeting);
    },
  });

  return {
    category,
    // A changed reason or note clears the last refusal, which no longer describes the form.
    setCategory: (value: MeetingCancelCategory) => {
      mutation.reset();
      setCategory(value);
    },
    note,
    setNote: (value: string) => {
      mutation.reset();
      setNote(value.slice(0, MEETING_CANCEL_NOTE_MAX));
    },
    noteMax: MEETING_CANCEL_NOTE_MAX,
    canSubmit: ready && payload !== null && !mutation.isPending,
    isSubmitting: mutation.isPending,
    error: mutation.error,
    // A second click while the first call runs is ignored; the backend also answers a repeat with no change.
    submit: async () => {
      if (!ready || !payload || mutation.isPending) return;
      await mutation.mutateAsync().catch(() => undefined);
    },
  };
}
