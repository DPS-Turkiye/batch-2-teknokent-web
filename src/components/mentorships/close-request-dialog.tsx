// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { PrimaryButton } from "@/components/common/primary-button";
import { SecondaryButton } from "@/components/common/secondary-button";

/** Closes a request with a reason its people read: the mentor's own, or a team's from the staff panel. */
export function CloseRequestDialog({
  title,
  hint,
  reasonLabel,
  reasonPlaceholder,
  reasonMaxLength,
  close,
}: {
  title: string;
  hint: string;
  reasonLabel: string;
  reasonPlaceholder: string;
  reasonMaxLength: number;
  close: {
    close: () => void;
    reason: string;
    setReason: (reason: string) => void;
    canSave: boolean;
    isSaving: boolean;
    error: string;
    save: () => void;
  };
}) {
  const t = useTranslations("mentorMentorships.closeDialog");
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
        aria-labelledby="close-request-eyebrow close-request-title"
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          // The panel this may be opened from closes on Escape too.
          event.preventDefault();
          close.close();
        }}
        className="w-full max-w-[520px] rounded-3xl bg-white p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p
              id="close-request-eyebrow"
              className="text-xs font-medium uppercase tracking-wide text-[#858c96]"
            >
              {t("eyebrow")}
            </p>
            <h2
              id="close-request-title"
              className="mt-1 text-[22px] font-semibold text-[#22262b]"
            >
              {title}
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
        <p className="mt-3 text-sm text-[#676e78]">{hint}</p>
        <label className="mt-5 block">
          <span className="text-sm font-medium text-[#22262b]">
            {reasonLabel}
          </span>
          <textarea
            ref={reasonRef}
            value={close.reason}
            readOnly={close.isSaving}
            aria-required="true"
            aria-invalid={showError || undefined}
            aria-describedby={showError ? "close-request-error" : undefined}
            onChange={(event) => close.setReason(event.target.value)}
            rows={4}
            maxLength={reasonMaxLength}
            placeholder={reasonPlaceholder}
            className="mt-2 w-full rounded-lg border border-[#d4d8dd] px-3.5 py-2.5 text-sm text-[#22262b] outline-none"
          />
        </label>
        {close.error ? (
          <p
            id="close-request-error"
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
