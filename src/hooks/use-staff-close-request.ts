"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { COORDINATOR_CALENDAR_QUERY_KEY } from "@/hooks/use-coordinator-calendar";
import { COORDINATOR_MEETINGS_QUERY_KEY } from "@/hooks/use-coordinator-meetings";
import { COORDINATOR_MENTORSHIPS_QUERY_KEY } from "@/hooks/use-coordinator-mentorships";
import { COORDINATOR_OVERVIEW_QUERY_KEY } from "@/hooks/use-coordinator-overview";
import { programTeamsQueryKey } from "@/hooks/use-program-teams";
import type { ClosableRequest } from "@/interfaces/coordinator-program";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { ToastTone } from "@/interfaces/toast";
import { closeRequestAsStaff } from "@/lib/client/mentor-requests";
import { errorMessage, formatDateTime } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/** Closes one of a team's requests from its panel, with a reason the requester and the mentor read. */
export function useStaffCloseRequest(programId: string) {
  const t = useTranslations("programTeams.drawer.requests");
  const locale = useLocale();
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
        // The close may have cancelled a planned meeting.
        COORDINATOR_CALENDAR_QUERY_KEY,
        COORDINATOR_MEETINGS_QUERY_KEY,
        COORDINATOR_OVERVIEW_QUERY_KEY,
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });

  function stateText(of: ClosableRequest) {
    if (of.meetingAt) {
      return t("planned", { date: formatDateTime(of.meetingAt, locale) });
    }
    return of.status === MentorshipRequestStatus.Accepted
      ? t("accepted")
      : t("waiting");
  }

  return {
    stateText,
    request,
    hint: request?.meetingAt
      ? t("hintWithMeeting", {
          date: formatDateTime(request.meetingAt, locale),
        })
      : t("hint"),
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
