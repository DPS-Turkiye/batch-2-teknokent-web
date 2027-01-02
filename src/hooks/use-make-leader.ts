"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  PERSON_SUMMARIES_KEY,
  useFounderChangeAvailable,
} from "@/hooks/use-change-founder";
import { ORGANIZATION_MEMBERS_QUERY_KEY } from "@/hooks/use-organization-members";
import { useOrganizationPrograms } from "@/hooks/use-programs";
import {
  TEAM_CHANGES_QUERY_KEY,
  type useTeamChanges,
} from "@/hooks/use-team-changes";
import type { OrganizationMember } from "@/interfaces/organization-member";
import { UserAccountStatus } from "@/interfaces/session";
import { ToastTone } from "@/interfaces/toast";
import { makeTeamLeader } from "@/lib/client/team-changes";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/**
 * "Takım lideri yap" on the Ekip tab: the leader hands the lead to a member and stays in the team. In a program the
 * coordinator approves first; outside one it happens at once.
 */
export function useMakeLeader(changes: ReturnType<typeof useTeamChanges>) {
  const t = useTranslations("startupTeam.makeLeader");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const available = useFounderChangeAvailable();
  // Until the programs are known, the dialog could promise a change at once that in fact waits for approval.
  const { isSuccess: programsKnown } = useOrganizationPrograms();
  const [chosen, setChosen] = useState<OrganizationMember | null>(null);

  const make = useMutation({
    mutationFn: (member: OrganizationMember) => makeTeamLeader(member.id),
    onSuccess: ({ waitingForApproval }, member) => {
      setChosen(null);
      for (const queryKey of [
        TEAM_CHANGES_QUERY_KEY,
        ORGANIZATION_MEMBERS_QUERY_KEY,
        PERSON_SUMMARIES_KEY,
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
      showToast({
        message: waitingForApproval
          ? t("requested")
          : t("changed", { name: member.fullName }),
        tone: ToastTone.Success,
      });
    },
    onError: (error) =>
      showToast({
        message: errorMessage(error, t("failed")),
        tone: ToastTone.Error,
      }),
  });

  return {
    ask: setChosen,
    // One leader request waits at a time, and nobody on the way out can lead.
    canMake: (member: OrganizationMember) =>
      available &&
      programsKnown &&
      changes.viewerIsLeader &&
      !changes.leaderRequestWaiting &&
      !member.founder &&
      member.status === UserAccountStatus.Approved &&
      !changes.changeFor(member.id),
    chosen,
    close: () => {
      if (!make.isPending) setChosen(null);
    },
    confirm: () => {
      if (chosen && !make.isPending) make.mutate(chosen);
    },
    isSending: make.isPending,
    needsApproval: changes.inProgram,
  };
}
