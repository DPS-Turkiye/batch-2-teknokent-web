"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import type { CreateMeetingBatch } from "@/components/mentor-dashboard/create-meeting-dialog";
import { postMeetingPreview } from "@/lib/client/meetings";
import { errorMessage } from "@/lib/utils";

/** Nothing is sent before the mentor has seen how many teams and mentors the session reaches. */
export function useCreateMeetingReview(
  onSubmit: (batch: CreateMeetingBatch) => Promise<void>,
) {
  const t = useTranslations("mentorCalendar.create.review");
  const check = useMutation({
    mutationFn: ({
      scheduledAt,
      durationMinutes,
      recipients,
    }: CreateMeetingBatch) =>
      postMeetingPreview({ scheduledAt, durationMinutes, recipients }),
  });

  return {
    start: (batch: CreateMeetingBatch) => check.mutate(batch),
    preview: check.data ?? null,
    isChecking: check.isPending,
    error: check.error ? errorMessage(check.error, t("failed")) : "",
    back: () => check.reset(),
    confirm: () => {
      if (check.data) void onSubmit(check.variables);
    },
  };
}
