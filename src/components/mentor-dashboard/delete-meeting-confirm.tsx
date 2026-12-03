// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { useMeetingRemoval } from "@/hooks/use-meeting-removal";

export function DeleteMeetingConfirm({
  meetingId,
  isBusy,
  onCancel,
  onConfirm,
}: {
  meetingId: string;
  isBusy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("mentorCalendar.modal.removal");
  const { removal, isChecking, error } = useMeetingRemoval(meetingId);
  const cancelButton = useRef<HTMLButtonElement>(null);
  // The confirmation opens where the keyboard is, so the count is read before anything can be deleted.
  useEffect(() => cancelButton.current?.focus(), []);
  return (
    <section className="border-t border-[#eef0f3] px-6 py-4 text-sm text-[#22262b]">
      <div aria-live="polite">
        {isChecking ? <p>{t("checking")}</p> : null}
        {error ? (
          <p
            role="alert"
            className="rounded-lg bg-[#fdeaea] px-3 py-2 text-[#b42318]"
          >
            {error.message || t("failed")}
          </p>
        ) : null}
        {removal ? (
          <p>
            {t("count", {
              meetings: removal.meetingCount,
              teams: removal.teamCount,
              mentors: removal.mentorCount,
            })}
          </p>
        ) : null}
      </div>
      <div className="mt-3 flex gap-2">
        <button
          ref={cancelButton}
          type="button"
          onClick={onCancel}
          className="rounded-full border border-[#d4d8dd] px-5 py-2 text-[12.5px]"
        >
          {t("cancel")}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={!removal || isBusy}
          className="rounded-full bg-[#b42318] px-5 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50"
        >
          {t("confirm")}
        </button>
      </div>
    </section>
  );
}
