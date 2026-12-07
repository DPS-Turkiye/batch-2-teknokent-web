"use client";

import { useMentorAvailabilitySettings } from "@/hooks/use-mentor-profile";
import { requestMeetingDurationMinutes } from "@/lib/meeting-duration";

export interface MentorMeetingDuration {
  minutes: number;
  /** False until the mentor's settings have loaded or failed; an accept waits for it so it never books a guess. */
  ready: boolean;
}

/**
 * How long a meeting booked from a mentorship request lasts, for the signed-in mentor: their own default meeting
 * length, or the fixed request length when their settings cannot be read. Mentor screens only: it reads the
 * mentor's settings.
 */
export function useMentorMeetingDuration(): MentorMeetingDuration {
  const settings = useMentorAvailabilitySettings();
  return {
    minutes: requestMeetingDurationMinutes(
      null,
      settings.data?.defaultMeetingDurationMinutes,
    ),
    ready: !settings.isPending,
  };
}
