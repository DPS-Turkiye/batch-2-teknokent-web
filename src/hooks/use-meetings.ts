"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

import {
  getMeetings,
  postMeeting,
  updateMeeting,
  type UpdateMeetingPayload,
} from "@/lib/client/meetings";
import { nextMeetLinkPoll, type MeetLinkWait } from "@/lib/meet-link";

export const MEETINGS_QUERY_KEY = ["meetings"] as const;

/**
 * Views that show Meet links pass `pollPendingLinks`: a new meeting gets its link
 * from a backend job a minute or two after it is saved, and the view should show
 * it without a reload. The interval is per observer, so one view per page polls.
 */
export function useMeetings({
  pollPendingLinks = false,
}: { pollPendingLinks?: boolean } = {}) {
  const wait = useRef<MeetLinkWait>(null);
  return useQuery({
    queryKey: MEETINGS_QUERY_KEY,
    queryFn: () => getMeetings(),
    refetchInterval: pollPendingLinks
      ? (query) => {
          // TanStack may call this several times per fetch; it is safe because the
          // same data at the same moment yields the same window.
          const next = nextMeetLinkPoll(
            query.state.data,
            wait.current,
            Date.now(),
          );
          wait.current = next.wait;
          return next.interval;
        }
      : false,
  });
}

export function useCreateMeeting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: postMeeting,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY }),
  });
}

export function useUpdateMeeting(id: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateMeetingPayload) => updateMeeting(id!, payload),
    onSuccess: (meeting) => {
      queryClient.setQueryData(
        MEETINGS_QUERY_KEY,
        (current: Awaited<ReturnType<typeof getMeetings>> | undefined) =>
          current?.map((item) => (item.id === meeting.id ? meeting : item)),
      );
    },
  });
}
