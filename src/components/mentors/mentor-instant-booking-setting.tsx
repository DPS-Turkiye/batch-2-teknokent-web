"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";
import { useId } from "react";

import { ToggleSwitch } from "@/components/common/toggle-switch";
import { useMentorInstantBooking } from "@/hooks/use-mentor-instant-booking";

/** A mentor's switch that lets startups book their open times outright; nothing for everyone else. */
export function MentorInstantBookingSetting() {
  const t = useTranslations("instantBooking.setting");
  const titleId = useId();
  const booking = useMentorInstantBooking();
  if (booking.enabled === null && !booking.loadFailed) return null;

  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="text-sm font-semibold text-[#22262b]">
        {t("title")}
      </h3>
      {booking.enabled === null ? (
        <p className="mt-2 text-sm text-[#d9464b]">{t("loadFailed")}</p>
      ) : (
        <div className="mt-2 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{t("label")}</p>
            <p className="text-xs text-[#858c96]">{t("hint")}</p>
          </div>
          <ToggleSwitch
            label={t("label")}
            checked={booking.enabled}
            onChange={booking.toggle}
          />
        </div>
      )}
      {booking.saveFailed ? (
        <p role="alert" className="mt-2 text-xs text-[#d9464b]">
          {t("saveFailed")}
        </p>
      ) : null}
    </section>
  );
}
