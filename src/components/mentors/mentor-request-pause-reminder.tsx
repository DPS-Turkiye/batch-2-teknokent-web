"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";
import { useId } from "react";

import { useMentorRequestPause } from "@/hooks/use-mentor-request-pause";

/** Reminds a mentor that new requests are off, since nothing turns them back on by itself. */
export function MentorRequestPauseReminder({
  className = "",
}: {
  className?: string;
}) {
  const t = useTranslations("mentorRequestPause");
  const titleId = useId();
  const pause = useMentorRequestPause();
  if (!pause.paused) return null;

  return (
    <section
      aria-labelledby={titleId}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f2ddbe] bg-[#fef6ec] px-4 py-3 ${className}`}
    >
      <div className="min-w-0 flex-1 basis-64">
        <h2 id={titleId} className="text-sm font-semibold text-[#22262b]">
          {t("reminder.title")}
        </h2>
        <p className="mt-0.5 text-xs leading-[18px] text-[#676e78]">
          {t("reminder.body")}
        </p>
        {pause.saveFailed ? (
          <p role="alert" className="mt-1 text-xs text-[#d9464b]">
            {t("saveFailed")}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={pause.resume}
        className="rounded-full border border-[#d4d8dd] bg-white px-4 py-2 text-[12.5px]! font-medium! text-[#22262b]"
      >
        {t("reminder.resume")}
      </button>
    </section>
  );
}
