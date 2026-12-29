"use client";

import { useSession } from "@/components/providers/session-provider";
import { useCreateMeetingBatch } from "@/hooks/use-create-meeting-batch";
import { useMentorAvailabilitySettings } from "@/hooks/use-mentor-profile";
import type { CreateMeetingBatch } from "@/interfaces/meeting";
import { newMeetingDurationMinutes } from "@/lib/meeting-duration";

/** The mentor's "Görüşme planla": the meeting is created at once, without a request to accept. */
export function usePlanWithMentee(onDone: () => void) {
  const { session } = useSession();
  const settings = useMentorAvailabilitySettings();
  const createMeeting = useCreateMeetingBatch();
  return {
    mentorName: session?.fullName ?? "",
    durationMinutes: newMeetingDurationMinutes(
      null,
      settings.data?.defaultMeetingDurationMinutes,
    ),
    isSaving: createMeeting.isPending,
    error: createMeeting.error,
    submit: async (batch: CreateMeetingBatch) => {
      // A failure stays in the dialog, which shows the mutation's error.
      await createMeeting.mutateAsync(batch).then(onDone, () => undefined);
    },
  };
}
