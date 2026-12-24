// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useLocale, useTranslations } from "next-intl";

import { DrawerSection } from "@/components/coordinator/drawer-section";
import { CloseRequestDialog } from "@/components/mentorships/close-request-dialog";
import { useTopicLabel } from "@/hooks/use-option-label";
import { useStaffCloseRequest } from "@/hooks/use-staff-close-request";
import type { ClosableRequest } from "@/interfaces/coordinator-program";
import { formatShortDate } from "@/lib/utils";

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
  const topicLabel = useTopicLabel();
  const closing = useStaffCloseRequest(programId);

  return (
    <>
      {requests.length > 0 ? (
        <DrawerSection title={t("title")} hint={t("titleHint")}>
          <ul className="divide-y divide-[#f0f2f4] rounded-2xl border border-[#e9ecef]">
            {requests.map((request) => (
              <li
                key={request.id}
                className="flex items-center gap-3 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] text-[#22262b]">
                    {request.mentorName}
                  </p>
                  <p className="line-clamp-2 text-[12.5px] text-[#676e78]">
                    {topicLabel(request.topic)}
                  </p>
                  <p className="text-[12px] text-[#676e78]">
                    {t("sentOn", {
                      date: formatShortDate(request.createdAt, locale),
                    })}{" "}
                    · {closing.stateText(request)}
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
        </DrawerSection>
      ) : null}
      {/* Outside the list, so a refusal stays readable when the list loads again without the request. */}
      {closing.request ? (
        <CloseRequestDialog
          title={closing.request.mentorName}
          hint={closing.hint}
          reasonLabel={t("reason")}
          reasonPlaceholder={t("reasonPlaceholder")}
          reasonMaxLength={500}
          close={closing}
        />
      ) : null}
    </>
  );
}
