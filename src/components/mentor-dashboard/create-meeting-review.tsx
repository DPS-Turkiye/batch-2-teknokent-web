// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import type { MeetingPreview } from "@/interfaces/meeting";

function focusOnMount(node: HTMLElement | null) {
  node?.focus();
}

export function CreateMeetingReview({
  preview,
  durationMinutes,
  copyTo,
  onToggleMentor,
  isSaving,
  error,
  onBack,
  onConfirm,
}: {
  preview: MeetingPreview;
  durationMinutes: number;
  copyTo: string[];
  onToggleMentor: (mentorId: string) => void;
  isSaving: boolean;
  error?: Error | null | undefined;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("mentorCalendar.create");
  return (
    <section className="mt-4 text-sm text-[#22262b]">
      <h3
        ref={focusOnMount}
        tabIndex={-1}
        className="text-base font-bold outline-none"
      >
        {t("review.title")}
      </h3>
      <p className="mt-2" aria-live="polite">
        {t("review.reach", {
          teams: preview.teamCount,
          mentors: copyTo.length,
        })}
      </p>
      <p className="mt-2">{t("review.duration", { count: durationMinutes })}</p>
      {preview.callerBusy ? (
        <p className="mt-3 rounded-lg bg-[#fff4ec] px-3 py-2 text-[#9e4400]">
          {t("review.callerBusy")}
        </p>
      ) : null}
      {preview.otherMentors.length > 0 ? (
        <fieldset className="mt-3">
          <legend className="font-semibold">{t("review.mentors")}</legend>
          <ul className="mt-1 max-h-60 space-y-1 overflow-y-auto">
            {preview.otherMentors.map((mentor) => (
              <li key={mentor.id}>
                <label
                  className={`flex items-center gap-2 ${mentor.busy ? "text-[#9e4400]" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={copyTo.includes(mentor.id)}
                    onChange={() => onToggleMentor(mentor.id)}
                    disabled={isSaving}
                    className="accent-[var(--ms-accent,#e86f22)]"
                  />
                  {mentor.busy
                    ? t("review.busyMentor", { name: mentor.fullName })
                    : mentor.fullName}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-[#fdeaea] px-3 py-2 text-xs text-[#b42318]"
        >
          {error.message}
        </p>
      ) : null}
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onBack}
          disabled={isSaving}
          className="flex-1 rounded-xl border border-[#d4d8dd] px-4 py-2.5 font-semibold disabled:opacity-60"
        >
          {t("review.back")}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isSaving}
          className="flex-1 rounded-xl bg-[var(--ms-accent,#e86f22)] px-4 py-2.5 font-semibold text-white hover:bg-[var(--ms-accent-hover,#ce5e19)] disabled:opacity-60"
        >
          {isSaving ? t("sending") : t("review.confirm")}
        </button>
      </div>
    </section>
  );
}
