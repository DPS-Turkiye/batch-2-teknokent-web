"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";

import { DangerButton } from "@/components/common/danger-button";
import { SecondaryButton } from "@/components/common/secondary-button";
import { useWithdrawRecordingConsent } from "@/hooks/use-recording-consent";

export function WithdrawRecordingConsent({ meetingId }: { meetingId: string }) {
  const t = useTranslations("recordingConsent.withdraw");
  const withdrawal = useWithdrawRecordingConsent(meetingId);

  if (!withdrawal.isConfirming) {
    return (
      <SecondaryButton onClick={withdrawal.start}>{t("start")}</SecondaryButton>
    );
  }
  return (
    <div role="group" aria-label={t("start")} className="space-y-2">
      <p className="text-xs leading-5 text-[#9b2c2c]">{t("warning")}</p>
      <div className="flex flex-wrap gap-2">
        <SecondaryButton
          onClick={withdrawal.cancel}
          disabled={withdrawal.isSaving}
        >
          {t("cancel")}
        </SecondaryButton>
        <DangerButton
          onClick={withdrawal.confirm}
          disabled={withdrawal.isSaving}
        >
          {t("confirm")}
        </DangerButton>
      </div>
    </div>
  );
}
