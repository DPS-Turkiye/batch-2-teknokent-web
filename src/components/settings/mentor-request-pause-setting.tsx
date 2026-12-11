"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";
import { useId } from "react";

import { ToggleSwitch } from "@/components/common/toggle-switch";
import { useMentorRequestPause } from "@/hooks/use-mentor-request-pause";

/** A mentor's switch that turns new mentorship requests off; nothing for everyone else. */
export function MentorRequestPauseSetting({
  className,
}: {
  className: string;
}) {
  const t = useTranslations("mentorRequestPause");
  const titleId = useId();
  const pause = useMentorRequestPause();
  if (pause.paused === null && !pause.loadFailed) return null;

  return (
    <section aria-labelledby={titleId} className={className}>
      <h2 id={titleId} className="text-sm font-semibold text-[#22262b]">
        {t("title")}
      </h2>
      {pause.paused === null ? (
        <p className="mt-2 text-sm text-[#d9464b]">{t("loadFailed")}</p>
      ) : (
        <div className="mt-2 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{t("label")}</p>
            <p className="text-xs text-[#858c96]">{t("hint")}</p>
          </div>
          <ToggleSwitch
            label={t("label")}
            checked={pause.paused}
            onChange={pause.toggle}
          />
        </div>
      )}
      {pause.saveFailed ? (
        <p role="alert" className="mt-2 text-xs text-[#d9464b]">
          {t("saveFailed")}
        </p>
      ) : null}
    </section>
  );
}
