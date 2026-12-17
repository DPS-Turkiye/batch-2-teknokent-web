"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";

import { PROGRAMS_QUERY_KEY, usePrograms } from "@/hooks/use-programs";
import { ToastTone } from "@/interfaces/toast";
import { requestToJoinPrograms } from "@/lib/client/programs";
import {
  joinablePrograms,
  mentorProgramMemberships,
  requestablePicks,
} from "@/lib/mentor-program-join";
import { toggled } from "@/lib/peer-meeting-report";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/**
 * An approved mentor's programs with each coordinator's decision, and "Başka bir programa katıl": ticked open
 * programs each get a request their coordinator decides. It only ever adds requests, one program at a time, so
 * no membership or decided request can be dropped from here.
 */
export function useMentorProgramJoin(mentorId: string) {
  const t = useTranslations("mentorProgramJoin");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const programsQuery = usePrograms();
  const programs = programsQuery.data;
  const [isPicking, setIsPicking] = useState(false);
  const [picks, setPicks] = useState<string[]>([]);

  const memberships = useMemo(
    () => mentorProgramMemberships(programs ?? [], mentorId),
    [programs, mentorId],
  );
  const joinable = useMemo(
    () => joinablePrograms(programs ?? [], mentorId),
    [programs, mentorId],
  );
  const picked = useMemo(
    () => requestablePicks(picks, joinable),
    [picks, joinable],
  );

  const request = useMutation({
    mutationFn: requestToJoinPrograms,
    onSuccess: (refused, programIds) => {
      const firstRefusal = refused[0];
      if (!firstRefusal) {
        showToast({
          message: t("sent", { count: programIds.length }),
          tone: ToastTone.Success,
        });
        setIsPicking(false);
        setPicks([]);
        return;
      }
      const sent = programIds.length - refused.length;
      if (sent > 0) {
        showToast({
          message: t("sent", { count: sent }),
          tone: ToastTone.Success,
        });
      }
      setPicks(refused.map((refusal) => refusal.programId));
      showToast({
        message: errorMessage(firstRefusal.error, t("failed")),
        tone: ToastTone.Error,
      });
    },
    onError: (error) =>
      showToast({
        message: errorMessage(error, t("failed")),
        tone: ToastTone.Error,
      }),
    // Some requests may have gone through even when another was refused.
    onSettled: () =>
      void queryClient.invalidateQueries({ queryKey: PROGRAMS_QUERY_KEY }),
  });

  const openPicker = useCallback(() => setIsPicking(true), []);
  const closePicker = useCallback(() => {
    setIsPicking(false);
    setPicks([]);
  }, []);
  const togglePick = useCallback(
    (programId: string) => setPicks((current) => toggled(current, programId)),
    [],
  );
  const { mutate } = request;
  const send = useCallback(() => {
    if (picked.length > 0) mutate(picked);
  }, [mutate, picked]);

  return {
    memberships,
    joinable,
    isLoading: programsQuery.isLoading,
    // A failed refetch keeps the list already shown.
    isError: programsQuery.isError && programs === undefined,
    isPicking,
    openPicker,
    closePicker,
    picked,
    togglePick,
    isSending: request.isPending,
    canSend: picked.length > 0 && !request.isPending,
    send,
  };
}
