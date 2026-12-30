"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";

import { SecondaryButton } from "@/components/common/secondary-button";
import { WithdrawRecordingConsent } from "@/components/recording-consent/withdraw-recording-consent";
import { useMeetingRecordingConsent } from "@/hooks/use-recording-consent";
import type { MeetingItem } from "@/interfaces/meeting";
import { RecordingConsentState } from "@/interfaces/recording-consent";

/** Where a meeting's consent stands and the reader's own answer; the mentor also sees who answered what. */
export function MeetingRecordingConsent({ meeting }: { meeting: MeetingItem }) {
  const t = useTranslations("recordingConsent");
  const { consent, change } = useMeetingRecordingConsent(meeting);
  if (!consent) return null;

  return (
    <section
      aria-label={t("section")}
      className="space-y-3 rounded-xl border border-[#e4e7ea] p-3 text-sm text-[#22262b]"
    >
      <div>
        <h3 className="text-xs font-semibold text-[#676e78]">{t("section")}</h3>
        <p className="mt-1">
          {consent.guestsExpected &&
          consent.state === RecordingConsentState.Refused
            ? t("stateGuests")
            : t(`state.${consent.state}`)}
        </p>
      </div>
      {consent.people.length ? (
        <ul className="space-y-1">
          {consent.people.map((person) => (
            <li
              key={person.userId}
              className="flex items-baseline justify-between gap-3"
            >
              <span className="truncate">{person.fullName}</span>
              <span className="shrink-0 text-xs text-[#676e78]">
                {t(`answer.${person.answer}`)}
                {person.guestsExpected ? ` · ${t("answerGuests")}` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {consent.myAnswer ? (
        <p className="text-xs text-[#676e78]">
          {t(`myAnswer.${consent.myAnswer}`)}
        </p>
      ) : null}
      {consent.canAnswer || consent.canWithdraw ? (
        <div className="flex flex-wrap items-start gap-2">
          {consent.canAnswer ? (
            <SecondaryButton onClick={change}>{t("change")}</SecondaryButton>
          ) : null}
          {consent.canWithdraw ? (
            <WithdrawRecordingConsent meetingId={meeting.id} />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
