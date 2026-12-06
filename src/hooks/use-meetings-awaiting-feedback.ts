"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type { MeetingItem } from "@/interfaces/meeting";
import { getRatedMeetingIds } from "@/lib/client/meetings";
import { HOME_TASK_FEEDBACK_MEETING_LIMIT } from "@/lib/const";

export const RATED_MEETINGS_QUERY_KEY = ["meeting-feedback", "rated"] as const;

/** The newest of these meetings the signed-in user has not rated yet, checked in one call. */
export function useMeetingsAwaitingFeedback(
  heldMeetings: MeetingItem[],
  limit = HOME_TASK_FEEDBACK_MEETING_LIMIT,
) {
  const candidates = heldMeetings.slice(0, limit);
  const ids = candidates.map((meeting) => meeting.id);
  const {
    data: rated,
    isError,
    isLoading,
  } = useQuery({
    queryKey: [...RATED_MEETINGS_QUERY_KEY, ids],
    queryFn: () => getRatedMeetingIds(ids),
    enabled: ids.length > 0,
    // The ids are part of the key: keep the last answer while a changed list is checked, instead of a loading flash.
    placeholderData: keepPreviousData,
  });
  return {
    candidates,
    feedbackMeetings: rated
      ? candidates.filter((meeting) => !rated.includes(meeting.id))
      : [],
    isFeedbackError: isError,
    isLoadingFeedback: isLoading,
  };
}
