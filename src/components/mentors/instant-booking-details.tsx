"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";

import type { MeetingItem } from "@/interfaces/meeting";

/** On a meeting a startup booked outright: says so, with the note the startup left; nothing on any other meeting. */
export function InstantBookingDetails({ meeting }: { meeting: MeetingItem }) {
  const t = useTranslations("instantBooking.meeting");
  if (meeting.instantBooking !== true) return null;

  return (
    <section className="space-y-1.5">
      <span className="inline-block rounded-full bg-[#fdede0] px-2.5 py-1 text-[11px] font-medium text-[#9e4400]">
        {t("badge")}
      </span>
      {meeting.bookingNote ? (
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase text-[#858c96]">
            {t("note")}
          </p>
          <p className="whitespace-pre-line text-xs text-[#4a5059]">
            {meeting.bookingNote}
          </p>
        </div>
      ) : null}
    </section>
  );
}
