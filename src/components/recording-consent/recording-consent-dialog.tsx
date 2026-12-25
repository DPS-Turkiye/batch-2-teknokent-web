"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useLocale, useTranslations } from "next-intl";

import { ModalDialog } from "@/components/common/modal-dialog";
import { SecondaryButton } from "@/components/common/secondary-button";
import { MeetingJoinLink } from "@/components/meeting-join-link";
import { useRecordingConsentDialog } from "@/hooks/use-recording-consent";
import { meetLinkHref } from "@/lib/meet-link";
import type { ConsentSubject } from "@/lib/recording-consent";
import { RECORDING_NOTICE_PATH } from "@/lib/recording-notice";
import { formatDateTime } from "@/lib/utils";

const TITLE_ID = "recording-consent-title";
const TEXT_ID = "recording-consent-text";
const NOTICE_ERROR_ID = "recording-consent-notice-error";
const LINK_CLASS =
  "text-[13px] font-medium text-[#676e78] underline underline-offset-2 hover:text-[#22262b] disabled:opacity-60";

/** Asks one person about one meeting. Yes and no look the same on purpose: neither may be the easier one. */
export function RecordingConsentDialog({
  subject,
  joinHref,
  onAnswered,
  onClose,
}: {
  subject: ConsentSubject;
  /** Set when the person is on their way into the meeting; they get there whatever they answer. */
  joinHref: string | null;
  onAnswered: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("recordingConsent");
  const locale = useLocale();
  const consent = useRecordingConsentDialog(subject, onAnswered, onClose);

  if (joinHref && consent.saved) {
    return (
      <ModalDialog labelledBy={TITLE_ID} onClose={onClose}>
        <h2 id={TITLE_ID} className="text-lg font-semibold text-[#22262b]">
          {t("saved")}
        </h2>
        <p role="status" className="text-sm text-[#4a5059]">
          {t(`state.${consent.saved.state}`)}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <SecondaryButton onClick={onClose}>{t("close")}</SecondaryButton>
          <MeetingJoinLink
            href={meetLinkHref(joinHref)}
            meeting={null}
            onJoin={onClose}
            className="inline-flex min-h-10 items-center rounded-lg bg-[var(--ms-accent,#e86f22)] px-4 text-sm font-semibold text-white"
          >
            {t("join")}
          </MeetingJoinLink>
        </div>
      </ModalDialog>
    );
  }

  return (
    <ModalDialog
      labelledBy={TITLE_ID}
      describedBy={TEXT_ID}
      onClose={onClose}
      panelClassName="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl outline-none"
    >
      <div className="space-y-1">
        <h2 id={TITLE_ID} className="text-lg font-semibold text-[#22262b]">
          {t("title")}
        </h2>
        <p className="text-sm font-medium text-[#22262b]">
          {[
            formatDateTime(subject.startsAt, locale),
            subject.mentorName,
            subject.organizationName,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {subject.agenda ? (
          <p className="text-sm text-[#676e78]">{subject.agenda}</p>
        ) : null}
      </div>

      <div id={TEXT_ID} className="space-y-4">
        <p className="rounded-lg bg-[#fff4ec] px-3 py-2 text-xs font-semibold text-[#9e4400]">
          {t("text.draft")}
        </p>
        <div className="space-y-2 text-sm leading-6 text-[#4a5059]">
          <p>{t("text.what")}</p>
          <p>{t("text.where")}</p>
          <p>{t("text.free")}</p>
          <p>{t("text.withdraw")}</p>
        </div>
      </div>

      <div className="space-y-1 text-sm text-[#22262b]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={consent.noticeRead}
              onChange={(event) => consent.setNoticeRead(event.target.checked)}
              disabled={consent.isSaving}
              aria-describedby={
                consent.asksToReadNotice ? NOTICE_ERROR_ID : undefined
              }
              className="size-4 shrink-0"
            />
            {t("noticeRead")}
          </label>
          <a
            href={RECORDING_NOTICE_PATH}
            target="_blank"
            rel="noreferrer"
            className={LINK_CLASS}
          >
            {t("noticeOpen")}
          </a>
        </div>
        {consent.asksToReadNotice ? (
          <p
            id={NOTICE_ERROR_ID}
            role="alert"
            className="text-xs text-[#9b2c2c]"
          >
            {t("noticeMissing")}
          </p>
        ) : null}
      </div>

      <label className="flex items-start gap-2 text-sm text-[#22262b]">
        <input
          type="checkbox"
          checked={consent.guestsExpected}
          onChange={(event) => consent.setGuestsExpected(event.target.checked)}
          disabled={consent.isSaving}
          className="mt-1 size-4 shrink-0"
        />
        <span>
          {t("guests")}
          <span className="block text-xs text-[#676e78]">
            {t("guestsHint")}
          </span>
        </span>
      </label>

      <div className="grid grid-cols-2 gap-2">
        <SecondaryButton onClick={consent.decline} disabled={consent.isSaving}>
          {t("decline")}
        </SecondaryButton>
        <SecondaryButton onClick={consent.accept} disabled={consent.isSaving}>
          {t("accept")}
        </SecondaryButton>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {joinHref ? (
          <MeetingJoinLink
            href={meetLinkHref(joinHref)}
            meeting={null}
            onJoin={onClose}
            className={LINK_CLASS}
          >
            {t("joinUnanswered")}
          </MeetingJoinLink>
        ) : (
          <button
            type="button"
            onClick={consent.notAttending}
            disabled={consent.isSaving}
            className={LINK_CLASS}
          >
            {t("notAttending")}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          disabled={consent.isSaving}
          className={LINK_CLASS}
        >
          {t("later")}
        </button>
      </div>
    </ModalDialog>
  );
}
