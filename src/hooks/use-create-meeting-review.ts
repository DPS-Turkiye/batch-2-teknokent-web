"use client";

import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import type { CreateMeetingBatch } from "@/interfaces/meeting";
import { postMeetingPreview } from "@/lib/client/meetings";
import { errorMessage } from "@/lib/utils";

/**
 * Nothing is sent before the mentor has seen how many teams the session reaches and who is booked then. Other
 * mentors get a copy only when the mentor ticks them here; none are ticked to begin with.
 */
export function useCreateMeetingReview(
  onSubmit: (batch: CreateMeetingBatch) => Promise<void>,
) {
  const t = useTranslations("mentorCalendar.create.review");
  const [copyTo, setCopyTo] = useState<string[]>([]);
  // A second click before the parent's saving state renders would send the session twice.
  const sending = useRef(false);
  const check = useMutation({
    mutationFn: ({
      scheduledAt,
      durationMinutes,
      recipients,
    }: CreateMeetingBatch) =>
      postMeetingPreview({ scheduledAt, durationMinutes, recipients }),
  });

  return {
    start: (batch: CreateMeetingBatch) => {
      setCopyTo([]);
      check.mutate(batch);
    },
    preview: check.data ?? null,
    isChecking: check.isPending,
    error: check.error ? errorMessage(check.error, t("failed")) : "",
    copyTo,
    toggleMentor: (mentorId: string) =>
      setCopyTo((current) =>
        current.includes(mentorId)
          ? current.filter((id) => id !== mentorId)
          : [...current, mentorId],
      ),
    back: () => check.reset(),
    confirm: async () => {
      const batch = check.variables;
      if (!check.data || !batch || sending.current) return;
      sending.current = true;
      try {
        await onSubmit({ ...batch, copyToMentorIds: copyTo });
      } finally {
        sending.current = false;
      }
    },
  };
}
