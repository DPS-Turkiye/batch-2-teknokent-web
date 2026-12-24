"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { COORDINATOR_MENTORSHIPS_QUERY_KEY } from "@/hooks/use-coordinator-mentorships";
import { programTeamsQueryKey } from "@/hooks/use-program-teams";
import type { ClosableRequest } from "@/interfaces/coordinator-program";
import { ToastTone } from "@/interfaces/toast";
import { closeRequestAsStaff } from "@/lib/client/mentor-requests";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/** Closes one of a team's requests from its panel, with a reason the requester and the mentor read. */
export function useStaffCloseRequest(programId: string) {
  const t = useTranslations("programTeams.drawer.requests");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [request, setRequest] = useState<ClosableRequest | null>(null);
  const [reason, setReason] = useState("");
  const trimmedReason = reason.trim();

  const closing = useMutation({
    mutationFn: closeRequestAsStaff,
    onSuccess: () => {
      showToast({ message: t("closed"), tone: ToastTone.Success });
      setRequest(null);
    },
    // Also after a refusal, which usually means the list is out of date.
    onSettled: () => {
      for (const queryKey of [
        programTeamsQueryKey(programId),
        COORDINATOR_MENTORSHIPS_QUERY_KEY,
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });

  return {
    request,
    open: (next: ClosableRequest) => {
      closing.reset();
      setReason("");
      setRequest(next);
    },
    /** Ignored while closing, so the answer always finds its own dialog. */
    close: () => {
      if (!closing.isPending) setRequest(null);
    },
    reason,
    setReason,
    canSave: trimmedReason !== "" && !closing.isPending,
    isSaving: closing.isPending,
    error: closing.error ? errorMessage(closing.error, t("failed")) : "",
    save: () => {
      if (!request || trimmedReason === "" || closing.isPending) return;
      closing.mutate({ id: request.id, reason: trimmedReason });
    },
  };
}
