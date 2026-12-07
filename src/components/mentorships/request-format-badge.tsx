// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import type { MentorshipRequest } from "@/interfaces/mentorship-request";

/** Says what the mentor is accepting, so a single-meeting request is not read as a long-term mentorship. */
export function RequestFormatBadge({
  request,
  withHint = false,
}: {
  request: Pick<MentorshipRequest, "mentorshipFormat">;
  withHint?: boolean;
}) {
  const t = useTranslations("mentorshipRequestFormat");
  const format = request.mentorshipFormat;

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <span className="inline-flex items-center rounded-full border border-[#cfe9ff] bg-[#f2f8fc] px-2.5 py-0.5 text-[11.5px] font-medium leading-[18px] text-[#1b7fcc]">
        {t(`label.${format}`)}
      </span>
      {withHint ? (
        <span className="text-xs leading-[18px] text-[#676e78]">
          {t(`hint.${format}`)}
        </span>
      ) : null}
    </span>
  );
}
