"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";
import { useId } from "react";

import { NumberStepper } from "@/components/common/number-stepper";
import { ToggleSwitch } from "@/components/common/toggle-switch";
import { useMentorMeetingCap } from "@/hooks/use-mentor-meeting-cap";
import { MeetingCapPeriod } from "@/interfaces/mentor";
import { MEETING_CAP_MAX, MEETING_CAP_MIN } from "@/lib/mentor-meeting-cap";

const PERIODS = [MeetingCapPeriod.Week, MeetingCapPeriod.Month] as const;

/** A mentor's "at most N meetings a week / a month"; nothing for everyone else. */
export function MentorMeetingCapSetting() {
  const t = useTranslations("mentorMeetingCap");
  const titleId = useId();
  const meetingCap = useMentorMeetingCap();
  const { cap, draft } = meetingCap;

  if (cap === null && !meetingCap.loadFailed) return null;

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h3 id={titleId} className="text-sm font-semibold text-[#22262b]">
        {t("title")}
      </h3>
      {cap === null ? (
        <p className="text-sm text-[#d9464b]">{t("loadFailed")}</p>
      ) : (
        <>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{t("label")}</p>
              <p className="text-xs text-[#858c96]">{t("hint")}</p>
            </div>
            <ToggleSwitch
              label={t("label")}
              checked={draft.on}
              onChange={meetingCap.toggle}
            />
          </div>
          {draft.on ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#22262b]">
              <span>{t("atMost")}</span>
              <NumberStepper
                label={t("count")}
                value={draft.limit}
                min={MEETING_CAP_MIN}
                max={MEETING_CAP_MAX}
                onChange={meetingCap.setLimit}
                onStep={meetingCap.stepLimit}
              />
              <span aria-hidden>/</span>
              <div
                role="group"
                aria-label={t("period")}
                className="inline-flex rounded-lg border border-[#d4d8dd] p-0.5"
              >
                {PERIODS.map((period) => (
                  <button
                    key={period}
                    type="button"
                    aria-pressed={draft.period === period}
                    onClick={() => meetingCap.setPeriod(period)}
                    className={`rounded-md px-3 py-1.5 text-sm ${
                      draft.period === period
                        ? "bg-[#26a4ff] text-white"
                        : "text-[#22262b]"
                    }`}
                  >
                    {t(`per.${period}`)}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {meetingCap.usage ? (
            <p className="text-xs text-[#676e78]">
              {t(`used.${meetingCap.usage.period}`, {
                used: meetingCap.usage.used,
                limit: meetingCap.usage.limit,
              })}
            </p>
          ) : null}
          {meetingCap.invalid ? (
            <p role="alert" className="text-xs text-[#d9464b]">
              {t("invalid", { min: MEETING_CAP_MIN, max: MEETING_CAP_MAX })}
            </p>
          ) : null}
          <div>
            <button
              type="button"
              onClick={meetingCap.save}
              disabled={
                !meetingCap.changed || meetingCap.invalid || meetingCap.isSaving
              }
              className="rounded-full bg-[#26a4ff] px-4 py-2 text-sm font-medium text-white disabled:bg-[#c9cdd2]"
            >
              {meetingCap.isSaving ? t("saving") : t("save")}
            </button>
          </div>
        </>
      )}
      {meetingCap.saveFailed ? (
        <p role="alert" className="text-xs text-[#d9464b]">
          {t("saveFailed")}
        </p>
      ) : null}
    </section>
  );
}
