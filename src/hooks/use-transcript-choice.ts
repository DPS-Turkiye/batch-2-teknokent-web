"use client";

import { useTranslations } from "next-intl";

import { useUpdateMeeting } from "@/hooks/use-meetings";
import type { MeetingItem } from "@/interfaces/meeting";
import { ToastTone } from "@/interfaces/toast";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/** The mentor's choice to get a transcript of a meeting, saved as soon as it changes. */
export function useTranscriptChoice(meeting: MeetingItem) {
  const t = useTranslations("mentorHome.banner");
  const { showToast } = useToast();
  const updateMeeting = useUpdateMeeting(meeting.id);

  return {
    transcribeRequested: meeting.transcribeRequested ?? false,
    isSaving: updateMeeting.isPending,
    toggleTranscript: () =>
      updateMeeting.mutate(
        { transcribeRequested: !meeting.transcribeRequested },
        {
          onError: (error) =>
            showToast({
              message: errorMessage(error, t("updateFailed")),
              tone: ToastTone.Error,
            }),
        },
      ),
  };
}
