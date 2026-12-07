"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import {
  mentorshipRequestsQueryKey,
  useMentorRequestDecision,
} from "@/hooks/use-mentorship-requests";
import {
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { ToastTone } from "@/interfaces/toast";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/**
 * Closes an accepted request that never got a meeting, from the mentor's request card: it is declined with a
 * reason the team reads. The backend refuses it once the request has a meeting.
 */
export function useCloseRequest() {
  const t = useTranslations("mentorMentorships.closeDialog");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const decision = useMentorRequestDecision();
  const [request, setRequest] = useState<MentorshipRequest | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const openRequestId = useRef<string | null>(null);
  // Set before the first await, so a second click in the same tick cannot send a second decline.
  const savingId = useRef<string | null>(null);
  const trimmedReason = reason.trim();

  function open(next: MentorshipRequest) {
    setReason("");
    setError("");
    openRequestId.current = next.id;
    setRequest(next);
  }

  async function save() {
    if (!request || trimmedReason === "" || savingId.current) return;
    const id = request.id;
    savingId.current = id;
    setError("");
    try {
      await decision.mutateAsync({
        id,
        status: MentorshipRequestStatus.Declined,
        message: trimmedReason,
        requestedDocuments: [],
      });
    } catch (caught) {
      if (openRequestId.current === id) {
        setError(errorMessage(caught, t("failed")));
      }
      // A refusal usually means the card is out of date (a meeting was booked meanwhile), so the list refreshes.
      void queryClient.invalidateQueries({
        queryKey: mentorshipRequestsQueryKey(UserRole.Mentor),
      });
      return;
    } finally {
      savingId.current = null;
    }
    showToast({ message: t("closed"), tone: ToastTone.Success });
    // Only the dialog this close came from shuts.
    if (openRequestId.current !== id) return;
    openRequestId.current = null;
    setRequest(null);
  }

  return {
    request,
    open,
    /** Ignored while closing, so the dialog the close belongs to is the one it shuts. */
    close: () => {
      if (decision.isPending) return;
      openRequestId.current = null;
      setRequest(null);
    },
    reason,
    setReason,
    canSave: trimmedReason !== "" && !decision.isPending,
    isSaving: decision.isPending,
    error,
    save: () => void save(),
  };
}

export type CloseRequestState = ReturnType<typeof useCloseRequest>;
