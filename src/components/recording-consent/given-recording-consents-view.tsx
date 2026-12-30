"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useLocale, useTranslations } from "next-intl";

import { AppShell } from "@/components/hoc/app-shell";
import { WithdrawRecordingConsent } from "@/components/recording-consent/withdraw-recording-consent";
import { useGivenRecordingConsents } from "@/hooks/use-recording-consent";
import { formatDateTime } from "@/lib/utils";

/** Every yes the person gave, so it can be taken back also for a meeting or a team they no longer see. */
export function GivenRecordingConsentsView() {
  const t = useTranslations("recordingConsent.given");
  const locale = useLocale();
  const { meetings, isLoading, isError } = useGivenRecordingConsents();

  return (
    <AppShell title={t("title")}>
      <div className="mx-auto w-full max-w-xl space-y-4 px-4 py-8 sm:px-8">
        <p className="text-sm text-[#676e78]">{t("intro")}</p>
        {isLoading ? (
          <p role="status" className="text-sm text-[#858c96]">
            {t("loading")}
          </p>
        ) : null}
        {isError ? (
          <p role="alert" className="text-sm text-[#9b2c2c]">
            {t("failed")}
          </p>
        ) : null}
        {!isLoading && !isError && meetings.length === 0 ? (
          <p className="text-sm text-[#676e78]">{t("empty")}</p>
        ) : null}
        <ul className="space-y-3">
          {meetings.map((meeting) => (
            <li
              key={meeting.meetingId}
              className="space-y-3 rounded-2xl border border-[#e4e7ea] bg-white p-4"
            >
              <div>
                <p className="text-sm font-semibold text-[#22262b]">
                  {formatDateTime(meeting.startsAt, locale)}
                </p>
                <p className="text-sm text-[#676e78]">
                  {[
                    meeting.mentorName,
                    meeting.organizationName,
                    meeting.agenda,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <WithdrawRecordingConsent meetingId={meeting.meetingId} />
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
