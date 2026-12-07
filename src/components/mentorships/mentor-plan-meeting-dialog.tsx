// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";

import { PrimaryButton } from "@/components/common/primary-button";
import { SecondaryButton } from "@/components/common/secondary-button";
import { TranscribeRequestedField } from "@/components/meetings/transcribe-requested-field";
import type { PlanRequestMeetingState } from "@/hooks/use-plan-request-meeting";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { mentorWorkspaceName } from "@/lib/mentorship-workspace";

/** The mentor books the meeting of an accepted request that has none, at a time agreed with the team. */
export function MentorPlanMeetingDialog({
  request,
  plan,
}: {
  request: MentorshipRequest;
  plan: PlanRequestMeetingState;
}) {
  const t = useTranslations("mentorMentorships.planDialog");
  const tName = useTranslations("mentorMentorships");
  const showIssue = plan.visibleIssue !== null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#32373e]/70 p-4"
      role="presentation"
      onClick={plan.close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mentor-plan-meeting-title"
        onKeyDown={(event) => {
          if (event.key === "Escape") plan.close();
        }}
        className="w-full max-w-[520px] rounded-3xl bg-white p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[#858c96]">
              {t("eyebrow")}
            </p>
            <h2
              id="mentor-plan-meeting-title"
              className="mt-1 text-[22px] font-semibold text-[#22262b]"
            >
              {mentorWorkspaceName(request, tName("startupFallback"))}
            </h2>
          </div>
          <button
            type="button"
            onClick={plan.close}
            aria-label={t("close")}
            className="grid size-6 place-items-center text-[#676e78] hover:text-[#22262b]"
          >
            <X className="size-6" />
          </button>
        </div>
        <p className="mt-3 text-sm text-[#676e78]">{t("hint")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <select
            value={plan.slot.date}
            aria-label={t("day")}
            aria-invalid={showIssue || undefined}
            aria-describedby={
              showIssue ? "mentor-plan-meeting-issue" : undefined
            }
            onChange={(event) => plan.updateSlot({ date: event.target.value })}
            className="min-h-11 min-w-[160px] flex-1 rounded-lg border border-[#d4d8dd] px-3 text-sm text-[#22262b] outline-none"
          >
            <option value="">{t("pickDay")}</option>
            {plan.dayOptions.map((day) => (
              <option key={day.value} value={day.value}>
                {day.label}
              </option>
            ))}
          </select>
          <input
            type="time"
            step={1800}
            value={plan.slot.time}
            aria-label={t("time")}
            aria-invalid={showIssue || undefined}
            aria-describedby={
              showIssue ? "mentor-plan-meeting-issue" : undefined
            }
            onChange={(event) => plan.updateSlot({ time: event.target.value })}
            className="min-h-11 min-w-[120px] flex-1 rounded-lg border border-[#d4d8dd] px-3 text-sm text-[#22262b] outline-none"
          />
        </div>
        <p
          id="mentor-plan-meeting-issue"
          aria-live="polite"
          className="mt-2 min-h-4 text-xs text-[#9e4400]"
        >
          {plan.visibleIssue ? t(`issue.${plan.visibleIssue}`) : null}
        </p>
        <label className="mt-5 block">
          <span className="text-sm font-medium text-[#22262b]">
            {t("meetLink")}
          </span>
          <input
            type="text"
            value={plan.meetLink}
            onChange={(event) => plan.setMeetLink(event.target.value)}
            placeholder="https://meet.google.com/..."
            className="mt-2 min-h-11 w-full rounded-lg border border-[#d4d8dd] px-3.5 text-sm text-[#22262b] outline-none"
          />
        </label>
        <TranscribeRequestedField
          checked={plan.transcribeRequested}
          onChange={plan.setTranscribeRequested}
        />
        {plan.error ? (
          <p role="alert" className="mt-3 text-xs text-red-700">
            {plan.error}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <SecondaryButton onClick={plan.close}>{t("cancel")}</SecondaryButton>
          <PrimaryButton disabled={!plan.canSave} onClick={plan.save}>
            {plan.isSaving ? t("saving") : t("save")}
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
