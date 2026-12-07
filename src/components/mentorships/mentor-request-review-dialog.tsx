"use client";

import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { PrimaryButton } from "@/components/common/primary-button";
import { SecondaryButton } from "@/components/common/secondary-button";
import { TranscribeRequestedField } from "@/components/meetings/transcribe-requested-field";
import {
  DocumentRequestTitleEditor,
  normalizeDocumentTitles,
  titlesOf,
  type DocumentTitleRow,
} from "@/components/mentorships/document-request-title-editor";
import { RequestDetailsPanel } from "@/components/mentorships/request-details-panel";
import { RequestFormatBadge } from "@/components/mentorships/request-format-badge";
import { useMentorMeetingDuration } from "@/hooks/use-mentor-meeting-duration";
import { useProposedSlots } from "@/hooks/use-proposed-slots";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import {
  decisionSlotOptions,
  upcomingPreferenceDays,
  type PreferredSlot,
} from "@/lib/mentor-availability-days";
import {
  mentorRequestStartupHref,
  mentorWorkspaceName,
  mentorWorkspacePerson,
} from "@/lib/mentorship-workspace";
import { MentorReviewMode } from "@/types/mentorship";

// Sent as the mentor's question, so it stays Turkish like other saved texts.
const DOCUMENTS_ONLY_QUESTION =
  "Görüşmeden önce aşağıdaki belgeleri paylaşır mısın?";

export function MentorRequestReviewDialog({
  request,
  initialMode = MentorReviewMode.Accept,
  isPending,
  error,
  onClose,
  onAccept,
  onPropose,
  onAskInfo,
}: {
  request: MentorshipRequest;
  initialMode?: MentorReviewMode;
  isPending: boolean;
  error: string;
  onClose: () => void;
  onAccept: (
    slot: PreferredSlot | null,
    meetLink: string,
    transcribeRequested: boolean,
    requestedDocuments: string[],
  ) => void;
  onPropose: (slots: PreferredSlot[], requestedDocuments: string[]) => void;
  onAskInfo: (question: string, requestedDocuments: string[]) => void;
}) {
  const t = useTranslations("mentorMentorships.review");
  const tName = useTranslations("mentorMentorships");
  const locale = useLocale();
  const meetingDuration = useMentorMeetingDuration();
  const slots = decisionSlotOptions(
    request.requesterMessage,
    meetingDuration.minutes,
    new Date(),
    locale,
  );
  const dayOptions = upcomingPreferenceDays(new Date(), 14, locale);
  const [mode, setMode] = useState(initialMode);
  const [selectedKey, setSelectedKey] = useState("");
  const [meetLink, setMeetLink] = useState("");
  const [transcribeRequested, setTranscribeRequested] = useState(false);
  const [documentTitleRows, setDocumentTitleRows] = useState<
    DocumentTitleRow[]
  >([]);
  const documentTitles = titlesOf(documentTitleRows);
  const [question, setQuestion] = useState("");
  const proposed = useProposedSlots();
  const selected = slots.find(
    (slot) => slot.available && slot.key === selectedKey,
  );
  const person = mentorWorkspacePerson(request);
  const anySlotOpen = slots.some((slot) => slot.available);
  // Same rule as the mentor home: a time that can still be booked must be picked, never assumed.
  // The meeting is booked at the mentor's own length, so the accept waits until that length is known.
  const canAccept =
    meetingDuration.ready && (!anySlotOpen || Boolean(selected));
  const canAskInfo =
    question.trim() !== "" ||
    normalizeDocumentTitles(documentTitles).length > 0;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#32373e]/70 p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-labelledby="mentor-request-review-title"
        className="max-h-[90vh] w-full max-w-[720px] overflow-y-auto rounded-3xl bg-white p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[#858c96]">
              {t("eyebrow")}
            </p>
            <h2
              id="mentor-request-review-title"
              className="mt-1 text-[28px] font-semibold leading-tight text-[#22262b]"
            >
              {mentorWorkspaceName(request, tName("startupFallback"))}
            </h2>
            {person ? (
              <p className="mt-1 text-sm text-[#676e78]">{person}</p>
            ) : null}
            {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
            <div className="mt-2">
              <RequestFormatBadge request={request} withHint />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="grid size-6 place-items-center text-[#676e78] hover:text-[#22262b]"
          >
            <X className="size-6" />
          </button>
        </div>

        <div className="mt-5">
          <RequestDetailsPanel request={request} showPreferredSlots={false} />
        </div>

        <div className="mt-5">
          <h3 className="text-base font-medium text-[#22262b]">
            {t("preferredTitle")}
          </h3>
          {slots.length === 0 ? (
            <p className="mt-2 text-sm text-[#676e78]">{t("noPreferred")}</p>
          ) : (
            <div className="mt-3 grid gap-2">
              <p className="text-xs text-[#858c96]">{t("pickSlotHint")}</p>
              {slots.map((slot) => {
                const selectedSlot =
                  mode === MentorReviewMode.Accept && slot.key === selectedKey;
                return (
                  <button
                    key={slot.key}
                    type="button"
                    aria-pressed={selectedSlot}
                    disabled={
                      mode !== MentorReviewMode.Accept || !slot.available
                    }
                    onClick={() => {
                      setMode(MentorReviewMode.Accept);
                      setSelectedKey(slot.key);
                    }}
                    className={`min-h-11 rounded-lg border px-4 text-left text-sm font-medium ${
                      selectedSlot
                        ? "border-[var(--ms-accent,#e86f22)] bg-[var(--ms-accent-soft,#fdebdd)] text-[var(--ms-accent,#e86f22)]"
                        : "border-[#e4e7ea] bg-white text-[#22262b] hover:border-[var(--ms-accent-border,#f2b78f)] disabled:opacity-50"
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-5 rounded-[10px] border border-[#e4e7ea] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="text-base font-medium text-[#22262b]">
                {t("proposeTitle")}
              </h3>
              <p className="mt-1 text-xs text-[#858c96]">{t("proposeHint")}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setMode(
                  mode === MentorReviewMode.Propose
                    ? MentorReviewMode.Accept
                    : MentorReviewMode.Propose,
                )
              }
              className="shrink-0 text-[13px] font-medium text-[var(--ms-accent,#e86f22)]"
            >
              {mode === MentorReviewMode.Propose
                ? t("backToMentee")
                : t("proposeOwn")}
            </button>
          </div>

          {mode === MentorReviewMode.Propose ? (
            <div className="mt-4 grid gap-2">
              {proposed.rows.map(({ slot, tooSoon, invalidTime }, index) => (
                <div
                  // eslint-disable-next-line react/no-array-index-key -- proposed slots are only ever appended, so a slot's position is its identity
                  key={index}
                  className="flex flex-wrap items-center gap-2 text-xs text-[#676e78]"
                >
                  <span className="w-16">
                    {t("slot", { number: index + 1 })}
                  </span>
                  <select
                    value={slot.date}
                    aria-label={t("slotDay", { number: index + 1 })}
                    aria-invalid={tooSoon || undefined}
                    aria-describedby={
                      tooSoon ? "mentor-propose-slots-hint" : undefined
                    }
                    onChange={(event) =>
                      proposed.update(index, { date: event.target.value })
                    }
                    className={`min-h-9 min-w-[132px] flex-1 rounded-lg border px-2.5 text-sm text-[#22262b] outline-none ${
                      tooSoon ? "border-red-400" : "border-[#d4d8dd]"
                    }`}
                  >
                    <option value="">{t("pickDay")}</option>
                    {dayOptions.map((day) => (
                      <option key={day.value} value={day.value}>
                        {day.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    step={1800}
                    value={slot.time}
                    aria-label={t("slotTime", { number: index + 1 })}
                    aria-invalid={invalidTime || undefined}
                    aria-describedby={
                      tooSoon ? "mentor-propose-slots-hint" : undefined
                    }
                    onChange={(event) =>
                      proposed.update(index, { time: event.target.value })
                    }
                    className={`min-h-9 min-w-[110px] flex-1 rounded-lg border px-2.5 text-sm text-[#22262b] outline-none ${
                      invalidTime ? "border-red-400" : "border-[#d4d8dd]"
                    }`}
                  />
                </div>
              ))}
              {proposed.issue ? (
                <p
                  id="mentor-propose-slots-hint"
                  aria-live="polite"
                  className="text-xs text-[#9e4400]"
                >
                  {t(`slotsIssue.${proposed.issue}`)}
                </p>
              ) : null}
              {proposed.canAdd ? (
                <button
                  type="button"
                  onClick={proposed.add}
                  className="mt-1 text-left text-[13px] font-medium text-[var(--ms-accent,#e86f22)]"
                >
                  {t("addSlot")}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {mode === MentorReviewMode.Accept ? (
          <>
            <label className="mt-5 block">
              <span className="text-base font-medium text-[#22262b]">
                {t("meetLink")}
              </span>
              <input
                type="text"
                value={meetLink}
                onChange={(event) => setMeetLink(event.target.value)}
                placeholder="https://meet.google.com/..."
                className="mt-2 min-h-11 w-full rounded-lg border border-[#d4d8dd] px-3.5 text-sm text-[#22262b] outline-none"
              />
            </label>

            <TranscribeRequestedField
              checked={transcribeRequested}
              onChange={setTranscribeRequested}
            />
          </>
        ) : null}

        {mode === MentorReviewMode.AskInfo ? (
          <label className="mt-5 block">
            <span className="text-base font-medium text-[#22262b]">
              {t("askTitle")}
            </span>
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              rows={4}
              maxLength={5000}
              placeholder={t("askPlaceholder")}
              className="mt-2 w-full rounded-lg border border-[#d4d8dd] px-3.5 py-2.5 text-sm text-[#22262b] outline-none"
            />
          </label>
        ) : null}

        <DocumentRequestTitleEditor
          rows={documentTitleRows}
          onChange={setDocumentTitleRows}
          disabled={isPending}
        />

        {error ? (
          <p role="alert" className="mt-4 text-xs text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <SecondaryButton href={mentorRequestStartupHref(request.id)}>
            {t("viewStartup")}
          </SecondaryButton>
          <SecondaryButton onClick={onClose}>{t("cancel")}</SecondaryButton>
          <SecondaryButton
            onClick={() =>
              setMode(
                mode === MentorReviewMode.AskInfo
                  ? MentorReviewMode.Accept
                  : MentorReviewMode.AskInfo,
              )
            }
          >
            {mode === MentorReviewMode.AskInfo ? t("back") : t("askInfo")}
          </SecondaryButton>
          {mode === MentorReviewMode.AskInfo ? (
            <PrimaryButton
              disabled={isPending || !canAskInfo}
              onClick={() =>
                onAskInfo(
                  question.trim() || DOCUMENTS_ONLY_QUESTION,
                  documentTitles,
                )
              }
            >
              {isPending ? t("sending") : t("send")}
            </PrimaryButton>
          ) : mode === MentorReviewMode.Propose ? (
            <PrimaryButton
              disabled={isPending || !proposed.canPropose}
              describedBy={
                proposed.issue ? "mentor-propose-slots-hint" : undefined
              }
              onClick={() => onPropose(proposed.validSlots(), documentTitles)}
            >
              {isPending ? t("sending") : t("sendProposals")}
            </PrimaryButton>
          ) : (
            <PrimaryButton
              disabled={isPending || !canAccept}
              onClick={() =>
                onAccept(
                  selected?.slot ?? null,
                  meetLink,
                  transcribeRequested,
                  documentTitles,
                )
              }
            >
              {isPending
                ? t("accepting")
                : selected
                  ? t("confirmSlot", { slot: selected.label })
                  : anySlotOpen
                    ? t("pickSlotFirst")
                    : t("accept")}
            </PrimaryButton>
          )}
        </div>
      </div>
    </div>
  );
}
