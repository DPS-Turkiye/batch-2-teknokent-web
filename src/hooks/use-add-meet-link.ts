"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { MEETINGS_QUERY_KEY, useUpdateMeeting } from "@/hooks/use-meetings";
import type { MeetingItem } from "@/interfaces/meeting";
import { ToastTone } from "@/interfaces/toast";
import { normalizeMeetLink } from "@/lib/meet-link";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/** Adding a Meet link by hand to a meeting that is about to start and that Menton has not given one. */
export function useAddMeetLink(meeting: MeetingItem) {
  const t = useTranslations("meetLink");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const updateMeeting = useUpdateMeeting(meeting.id);
  const [link, setLink] = useState("");
  const meetLink = normalizeMeetLink(link);

  return {
    link,
    setLink: (value: string) => {
      setLink(value);
      if (updateMeeting.isError) updateMeeting.reset();
    },
    canSave: meetLink !== "" && !updateMeeting.isPending,
    isSaving: updateMeeting.isPending,
    error: updateMeeting.error
      ? errorMessage(updateMeeting.error, t("addFailed"))
      : "",
    save: () =>
      updateMeeting.mutate(
        { meetLink },
        {
          onSuccess: () =>
            showToast({ message: t("added"), tone: ToastTone.Success }),
          // The session's other meetings got the link too; and a refusal may mean that someone else was faster.
          onSettled: () =>
            void queryClient.invalidateQueries({
              queryKey: MEETINGS_QUERY_KEY,
            }),
        },
      ),
  };
}
