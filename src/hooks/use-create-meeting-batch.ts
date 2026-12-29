"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { MEETINGS_QUERY_KEY } from "@/hooks/use-meetings";
import { mentorshipRequestsQueryKey } from "@/hooks/use-mentorship-requests";
import type { CreateMeetingBatch } from "@/interfaces/meeting";
import { UserRole } from "@/interfaces/session";
import { postMeetingBatch } from "@/lib/client/meetings";

/** The mentor's session with one or more teams, in one call; an empty link is left out so Menton makes one. */
export function useCreateMeetingBatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ meetLink, ...batch }: CreateMeetingBatch) =>
      postMeetingBatch(meetLink ? { ...batch, meetLink } : batch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ["meeting-room"] });
      void queryClient.invalidateQueries({
        queryKey: mentorshipRequestsQueryKey(UserRole.Mentor),
      });
    },
  });
}
