// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { useCancelMeeting } from "@/hooks/use-cancel-meeting";
import type { MeetingItem } from "@/interfaces/meeting";
import { MEETING_CANCEL_CATEGORIES } from "@/lib/meeting-cancel";
import { errorMessage } from "@/lib/utils";

/**
 * Cancels one meeting: a category is required, a note optional. `summary` says what the cancel will reach; while
 * `ready` is false (that summary is not known yet) the cancel cannot be sent.
 */
export function CancelMeetingForm({
  meetingId,
  summary,
  ready = true,
  onBack,
  onCancelled,
}: {
  meetingId: string;
  summary?: ReactNode;
  ready?: boolean;
  onBack: () => void;
  onCancelled?: (meeting: MeetingItem) => void;
}) {
  const t = useTranslations("meetingCancel");
  const form = useCancelMeeting(meetingId, onCancelled, ready);
  const legendId = useId();
  const noteId = useId();
  const noteHintId = useId();
  const firstChoice = useRef<HTMLInputElement>(null);
  // The form opens where the keyboard is, so the reason is chosen before anything else.
  useEffect(() => firstChoice.current?.focus(), []);

  return (
    <form
      aria-label={t("title")}
      className="border-t border-[#eef0f3] px-6 py-4 text-sm text-[#22262b]"
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
    >
      {summary ? <div aria-live="polite">{summary}</div> : null}
      <fieldset className="mt-2">
        <legend id={legendId} className="text-[12.5px] font-semibold">
          {t("category")}
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {MEETING_CANCEL_CATEGORIES.map((category, index) => (
            <label
              key={category}
              className="flex items-center gap-1.5 rounded-full border border-[#d4d8dd] px-3 py-1.5 text-[12.5px] has-[:checked]:border-[#b42318] has-[:checked]:bg-[#fdeaea]"
            >
              <input
                ref={index === 0 ? firstChoice : undefined}
                type="radio"
                name={`${legendId}-category`}
                value={category}
                required
                checked={form.category === category}
                onChange={() => form.setCategory(category)}
              />
              {t(`categories.${category}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <label
        htmlFor={noteId}
        className="mt-3 block text-[12.5px] font-semibold"
      >
        {t("note")}
      </label>
      <textarea
        id={noteId}
        aria-describedby={noteHintId}
        value={form.note}
        maxLength={form.noteMax}
        rows={3}
        onChange={(event) => form.setNote(event.target.value)}
        className="mt-1 w-full rounded-lg border border-[#d4d8dd] px-3 py-2 text-[12.5px]"
      />
      <p
        id={noteHintId}
        className="mt-1 flex justify-between text-[11px] text-[#858c96]"
      >
        <span>{t("noteHint")}</span>
        <span>
          {t("noteCount", { count: form.note.length, max: form.noteMax })}
        </span>
      </p>
      {form.error ? (
        <p
          role="alert"
          className="mt-2 rounded-lg bg-[#fdeaea] px-3 py-2 text-[#b42318]"
        >
          {errorMessage(form.error, t("failed")) || t("failed")}
        </p>
      ) : null}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full border border-[#d4d8dd] px-5 py-2 text-[12.5px]"
        >
          {t("back")}
        </button>
        <button
          type="submit"
          disabled={!form.canSubmit}
          className="rounded-full bg-[#b42318] px-5 py-2 text-[12.5px] font-semibold text-white disabled:opacity-50"
        >
          {form.isSubmitting ? t("submitting") : t("confirm")}
        </button>
      </div>
    </form>
  );
}
