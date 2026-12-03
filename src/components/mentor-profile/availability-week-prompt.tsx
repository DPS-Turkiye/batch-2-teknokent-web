"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { CalendarClock } from "lucide-react";
import { useTranslations } from "next-intl";

import { ModalDialog } from "@/components/common/modal-dialog";
import {
  AvailabilityDialog,
  pillButtonClass,
} from "@/components/mentor-profile/availability-dialog";
import { useAvailabilityWeekPrompt } from "@/hooks/use-availability-week";

export function AvailabilityWeekPrompt() {
  const t = useTranslations("availabilityWeek");
  const prompt = useAvailabilityWeekPrompt();

  if (prompt.isEditing) {
    return <AvailabilityDialog onClose={prompt.closeEditor} />;
  }
  if (!prompt.isOpen) return null;

  return (
    <ModalDialog
      labelledBy="availability-week-title"
      onClose={prompt.dismiss}
      panelClassName="w-full max-w-[460px] rounded-[24px] bg-white p-6 shadow-[0_16px_48px_rgba(0,0,0,0.18)] outline-none"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e9f6ff] text-[#26a4ff]">
          <CalendarClock className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-1.5">
          <h2
            id="availability-week-title"
            className="text-[17px] font-semibold leading-[26px] text-[#22262b]"
          >
            {t("title")}
          </h2>
          <p className="text-[13px] font-medium text-[#26a4ff]">
            {t("week", { range: prompt.rangeLabel })}
          </p>
          <p className="text-[13px] leading-5 text-[#4a5059]">{t("body")}</p>
          <p className="text-xs leading-[18px] text-[#676e78]">{t("kept")}</p>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-2.5">
        <button
          type="button"
          onClick={prompt.dismiss}
          disabled={prompt.isBusy}
          className={`${pillButtonClass} text-[#676e78] disabled:opacity-50`}
        >
          {t("later")}
        </button>
        <button
          type="button"
          onClick={prompt.update}
          disabled={prompt.isBusy}
          className={`${pillButtonClass} border border-[#d4d8dd] bg-white text-[#4a5059] disabled:opacity-50`}
        >
          {t("update")}
        </button>
        <button
          type="button"
          onClick={prompt.confirm}
          disabled={prompt.isBusy}
          className={`${pillButtonClass} bg-[#26a4ff] text-white disabled:opacity-50`}
        >
          {t("confirm")}
        </button>
      </div>
    </ModalDialog>
  );
}
