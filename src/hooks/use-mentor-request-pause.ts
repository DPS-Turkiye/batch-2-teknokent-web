"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { useSession } from "@/components/providers/session-provider";
import type { MentorRequestPause } from "@/interfaces/mentor";
import { UserRole } from "@/interfaces/session";
import { ToastTone } from "@/interfaces/toast";
import {
  getRequestPause,
  updateRequestPause,
} from "@/lib/client/mentor-profile";
import { useToast } from "@/stores/toast-store";

export const MENTOR_REQUEST_PAUSE_QUERY_KEY = ["mentor-request-pause"] as const;

/** Whether the signed-in mentor turned new requests off; `paused` stays null for everyone else. */
export function useMentorRequestPause() {
  const t = useTranslations("mentorRequestPause");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { session } = useSession();
  const isMentor = session?.role === UserRole.Mentor;

  const pause = useQuery({
    queryKey: MENTOR_REQUEST_PAUSE_QUERY_KEY,
    queryFn: getRequestPause,
    enabled: isMentor,
  });
  const save = useMutation({
    mutationKey: MENTOR_REQUEST_PAUSE_QUERY_KEY,
    mutationFn: (next: MentorRequestPause) => updateRequestPause(next),
    // The switch moves at once; a failed save puts it back.
    onMutate: async (next) => {
      await queryClient.cancelQueries({
        queryKey: MENTOR_REQUEST_PAUSE_QUERY_KEY,
      });
      const previous = queryClient.getQueryData<MentorRequestPause | null>(
        MENTOR_REQUEST_PAUSE_QUERY_KEY,
      );
      queryClient.setQueryData(MENTOR_REQUEST_PAUSE_QUERY_KEY, next);
      return { previous };
    },
    onError: (_error, _next, context) =>
      queryClient.setQueryData(
        MENTOR_REQUEST_PAUSE_QUERY_KEY,
        context?.previous,
      ),
    onSuccess: (saved) =>
      queryClient.setQueryData(MENTOR_REQUEST_PAUSE_QUERY_KEY, saved),
  });

  // The cache has no user in its key, so someone else signing in after a mentor must not read it.
  const paused = isMentor ? (pause.data?.paused ?? null) : null;

  // One save at a time, also between the switch and the reminder: answers arriving out of order would
  // leave the switch showing the wrong state.
  const change = (next: boolean, options?: { onSuccess: () => void }) => {
    const saving = queryClient.isMutating({
      mutationKey: MENTOR_REQUEST_PAUSE_QUERY_KEY,
    });
    if (saving === 0) save.mutate({ paused: next }, options);
  };

  return {
    paused,
    loadFailed: Boolean(pause.error),
    saveFailed: Boolean(save.error),
    toggle: () => change(!paused),
    // The reminder goes away with the pause, so a toast says what happened.
    resume: () =>
      change(false, {
        onSuccess: () =>
          showToast({
            message: t("reminder.resumed"),
            tone: ToastTone.Success,
          }),
      }),
  };
}
