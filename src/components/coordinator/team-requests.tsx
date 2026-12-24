// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useLocale, useTranslations } from "next-intl";

import { CloseRequestDialog } from "@/components/mentorships/close-request-dialog";
import { useOptionLabel } from "@/hooks/use-option-label";
import { useStaffCloseRequest } from "@/hooks/use-staff-close-request";
import type { ClosableRequest } from "@/interfaces/coordinator-program";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { formatDateTime, formatShortDate } from "@/lib/utils";

/** The team's requests a coordinator or an admin can close when one was made by mistake. */
export function TeamRequests({
  programId,
  requests,
}: {
  programId: string;
  requests: ClosableRequest[];
}) {
  const t = useTranslations("programTeams.drawer.requests");
  const locale = useLocale();
  const optionLabel = useOptionLabel();
  const closing = useStaffCloseRequest(programId);

  function stateOf(request: ClosableRequest) {
    if (request.meetingAt) {
      return t("planned", { date: formatDateTime(request.meetingAt, locale) });
    }
    return request.status === MentorshipRequestStatus.Accepted
      ? t("accepted")
      : t("waiting");
  }

  return (
    <>
      <ul className="divide-y divide-[#f0f2f4] rounded-2xl border border-[#e9ecef]">
        {requests.map((request) => (
          <li key={request.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] text-[#22262b]">
                {request.mentorName}
              </p>
              <p className="line-clamp-2 text-[12.5px] text-[#676e78]">
                {optionLabel("mentorTopic", request.topic)}
              </p>
              <p className="text-[12px] text-[#676e78]">
                {t("sentOn", {
                  date: formatShortDate(request.createdAt, locale),
                })}{" "}
                · {stateOf(request)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => closing.open(request)}
              aria-label={t("closeNamed", { mentor: request.mentorName })}
              className="shrink-0 whitespace-nowrap rounded-full border border-[#e9ecef] px-3 py-1.5 text-[12px] font-medium text-[#22262b]"
            >
              {t("close")}
            </button>
          </li>
        ))}
      </ul>
      {closing.request ? (
        <CloseRequestDialog
          title={closing.request.mentorName}
          hint={
            closing.request.meetingAt
              ? t("hintWithMeeting", {
                  date: formatDateTime(closing.request.meetingAt, locale),
                })
              : t("hint")
          }
          reasonLabel={t("reason")}
          reasonPlaceholder={t("reasonPlaceholder")}
          reasonMaxLength={500}
          close={closing}
        />
      ) : null}
    </>
  );
}
