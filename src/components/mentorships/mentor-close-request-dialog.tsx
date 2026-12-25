// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { CloseRequestDialog } from "@/components/mentorships/close-request-dialog";
import type { CloseRequestState } from "@/hooks/use-close-request";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { mentorWorkspaceName } from "@/lib/mentorship-workspace";

/** The mentor closes an accepted request that never got a meeting, telling the team why. */
export function MentorCloseRequestDialog({
  request,
  close,
}: {
  request: MentorshipRequest;
  close: CloseRequestState;
}) {
  const t = useTranslations("mentorMentorships");
  return (
    <CloseRequestDialog
      title={mentorWorkspaceName(request, t("startupFallback"))}
      hint={t("closeDialog.hint")}
      reasonLabel={t("closeDialog.reason")}
      reasonPlaceholder={t("closeDialog.reasonPlaceholder")}
      reasonMaxLength={5000}
      close={close}
    />
  );
}
