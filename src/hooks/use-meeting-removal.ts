"use client";

import { useQuery } from "@tanstack/react-query";

import { getMeetingRemoval } from "@/lib/client/meetings";

/** How many calendar entries deleting the meeting would remove, asked fresh each time the confirmation opens. */
export function useMeetingRemoval(meetingId: string) {
  const query = useQuery({
    queryKey: ["meeting-removal", meetingId],
    queryFn: () => getMeetingRemoval(meetingId),
    retry: false,
    gcTime: 0,
  });
  return {
    removal: query.data,
    isChecking: query.isPending,
    error: query.error,
  };
}
