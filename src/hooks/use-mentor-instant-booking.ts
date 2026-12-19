"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useSession } from "@/components/providers/session-provider";
import type { MentorInstantBooking } from "@/interfaces/mentor";
import { UserRole } from "@/interfaces/session";
import {
  getInstantBooking,
  updateInstantBooking,
} from "@/lib/client/mentor-profile";

export const MENTOR_INSTANT_BOOKING_QUERY_KEY = [
  "mentor-instant-booking",
] as const;

/** Whether the signed-in mentor lets startups book their open times outright; `enabled` stays null for everyone else. */
export function useMentorInstantBooking() {
  const queryClient = useQueryClient();
  const { session } = useSession();
  const isMentor = session?.role === UserRole.Mentor;

  const query = useQuery({
    queryKey: MENTOR_INSTANT_BOOKING_QUERY_KEY,
    queryFn: getInstantBooking,
    enabled: isMentor,
  });
  const save = useMutation({
    mutationKey: MENTOR_INSTANT_BOOKING_QUERY_KEY,
    mutationFn: (next: MentorInstantBooking) => updateInstantBooking(next),
    // The switch moves at once; a failed save puts it back.
    onMutate: async (next) => {
      await queryClient.cancelQueries({
        queryKey: MENTOR_INSTANT_BOOKING_QUERY_KEY,
      });
      const previous = queryClient.getQueryData<MentorInstantBooking | null>(
        MENTOR_INSTANT_BOOKING_QUERY_KEY,
      );
      queryClient.setQueryData(MENTOR_INSTANT_BOOKING_QUERY_KEY, next);
      return { previous };
    },
    onError: (_error, _next, context) =>
      queryClient.setQueryData(
        MENTOR_INSTANT_BOOKING_QUERY_KEY,
        context?.previous,
      ),
    onSuccess: (saved) =>
      queryClient.setQueryData(MENTOR_INSTANT_BOOKING_QUERY_KEY, saved),
  });

  // The cache has no user in its key, so someone else signing in after a mentor must not read it.
  const enabled = isMentor ? (query.data?.enabled ?? null) : null;

  return {
    enabled,
    loadFailed: Boolean(query.error),
    saveFailed: Boolean(save.error),
    // One save at a time: answers arriving out of order would leave the switch showing the wrong state.
    toggle: () => {
      const saving = queryClient.isMutating({
        mutationKey: MENTOR_INSTANT_BOOKING_QUERY_KEY,
      });
      if (saving === 0 && enabled !== null) save.mutate({ enabled: !enabled });
    },
  };
}
