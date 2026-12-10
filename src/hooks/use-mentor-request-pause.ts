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

  const pause = useQuery({
    queryKey: MENTOR_REQUEST_PAUSE_QUERY_KEY,
    queryFn: getRequestPause,
    enabled: session?.role === UserRole.Mentor,
  });
  const save = useMutation({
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

  const paused = pause.data?.paused ?? null;

  return {
    paused,
    loadFailed: Boolean(pause.error),
    saveFailed: Boolean(save.error),
    toggle: () => save.mutate({ paused: !paused }),
    // The reminder goes away with the pause, so a toast says what happened.
    resume: () =>
      save.mutate(
        { paused: false },
        {
          onSuccess: () =>
            showToast({
              message: t("reminder.resumed"),
              tone: ToastTone.Success,
            }),
        },
      ),
  };
}
