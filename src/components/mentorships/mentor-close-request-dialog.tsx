// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { PrimaryButton } from "@/components/common/primary-button";
import { SecondaryButton } from "@/components/common/secondary-button";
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
  const t = useTranslations("mentorMentorships.closeDialog");
  const tName = useTranslations("mentorMentorships");
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const showError = close.error !== "";

  // Focus starts in the dialog, so Escape works right away and the reason can be typed at once.
  useEffect(() => {
    reasonRef.current?.focus();
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#32373e]/70 p-4"
      role="presentation"
      onClick={close.close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mentor-close-request-eyebrow mentor-close-request-title"
        onKeyDown={(event) => {
          if (event.key === "Escape") close.close();
        }}
        className="w-full max-w-[520px] rounded-3xl bg-white p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p
              id="mentor-close-request-eyebrow"
              className="text-xs font-medium uppercase tracking-wide text-[#858c96]"
            >
              {t("eyebrow")}
            </p>
            <h2
              id="mentor-close-request-title"
              className="mt-1 text-[22px] font-semibold text-[#22262b]"
            >
              {mentorWorkspaceName(request, tName("startupFallback"))}
            </h2>
          </div>
          <button
            type="button"
            onClick={close.close}
            disabled={close.isSaving}
            aria-label={t("dismiss")}
            className="grid size-6 place-items-center text-[#676e78] hover:text-[#22262b]"
          >
            <X className="size-6" />
          </button>
        </div>
        <p className="mt-3 text-sm text-[#676e78]">{t("hint")}</p>
        <label className="mt-5 block">
          <span className="text-sm font-medium text-[#22262b]">
            {t("reason")}
          </span>
          <textarea
            ref={reasonRef}
            value={close.reason}
            readOnly={close.isSaving}
            aria-required="true"
            aria-invalid={showError || undefined}
            aria-describedby={
              showError ? "mentor-close-request-error" : undefined
            }
            onChange={(event) => close.setReason(event.target.value)}
            rows={4}
            maxLength={5000}
            placeholder={t("reasonPlaceholder")}
            className="mt-2 w-full rounded-lg border border-[#d4d8dd] px-3.5 py-2.5 text-sm text-[#22262b] outline-none"
          />
        </label>
        {close.error ? (
          <p
            id="mentor-close-request-error"
            role="alert"
            className="mt-3 text-xs text-red-700"
          >
            {close.error}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <SecondaryButton onClick={close.close} disabled={close.isSaving}>
            {t("cancel")}
          </SecondaryButton>
          <PrimaryButton disabled={!close.canSave} onClick={close.save}>
            {close.isSaving ? t("saving") : t("save")}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
