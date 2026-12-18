"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { PrimaryButton } from "@/components/common/primary-button";
import { SecondaryButton } from "@/components/common/secondary-button";
import type { useInstantBooking } from "@/hooks/use-instant-booking";
import type {
  MentorAvailabilitySlot,
  MentorProfile,
} from "@/interfaces/mentor";
import { formatSlotDateTime } from "@/lib/format";
import {
  INSTANT_BOOKING_NOTE_MAX,
  INSTANT_BOOKING_TOPIC_MAX,
  InstantBookingIssue,
} from "@/lib/instant-booking";

const MEETINGS_HREF = "/mentorships?tab=active";

const ISSUE_KEYS = {
  [InstantBookingIssue.Topic]: "issueTopic",
  [InstantBookingIssue.Note]: "issueNote",
  [InstantBookingIssue.NoteTooLong]: "issueNoteTooLong",
} as const;

/** The booking form for one of the mentor's open times, then the confirmation once it is booked. */
export function InstantBookingDialog({
  mentor,
  slot,
  booking,
}: {
  mentor: MentorProfile;
  slot: MentorAvailabilitySlot;
  booking: ReturnType<typeof useInstantBooking>;
}) {
  const t = useTranslations("instantBooking");
  const tTopics = useTranslations("mentorRequest");
  const locale = useLocale();
  const titleId = useId();
  const noteId = useId();
  const issueId = useId();
  const countId = useId();
  const when = formatSlotDateTime(slot.startsAt, locale);

  // Each state is its own dialog (key), so the confirmation takes focus when the form's button goes away.
  if (booking.booked) {
    return (
      <ModalDialog key="done" labelledBy={titleId} onClose={booking.close}>
        <h2 id={titleId} className="text-lg font-semibold text-[#22262b]">
          {t("done.title")}
        </h2>
        <p role="status" className="text-sm text-[#4a5059]">
          {t("done.body", {
            name: mentor.fullName,
            when: formatSlotDateTime(booking.booked.scheduledAt, locale),
          })}
        </p>
        <div className="flex justify-end gap-2">
          <SecondaryButton onClick={booking.close}>
            {t("dialog.close")}
          </SecondaryButton>
          <PrimaryButton href={MEETINGS_HREF}>{t("done.link")}</PrimaryButton>
        </div>
      </ModalDialog>
    );
  }

  const { draft, issue } = booking;
  const noteIssue =
    issue === InstantBookingIssue.Note ||
    issue === InstantBookingIssue.NoteTooLong;
  return (
    <ModalDialog key="form" labelledBy={titleId} onClose={booking.close}>
      <div>
        <h2 id={titleId} className="text-lg font-semibold text-[#22262b]">
          {t("dialog.title")}
        </h2>
        <p className="mt-1 text-sm text-[#676e78]">
          {t("dialog.with", { name: mentor.fullName })} ·{" "}
          {t("dialog.when", { when, minutes: slot.durationMinutes })}
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-[#676e78]">
          {t("dialog.topic")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {booking.topics.map((topic) => (
            <button
              key={topic.id}
              type="button"
              aria-pressed={topic.id === draft.topicId}
              onClick={() => booking.setTopic(topic.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                topic.id === draft.topicId
                  ? "border-[#e86f22] bg-[#fdede0] text-[#9e4400]"
                  : "border-[#e4e7ea] bg-white text-[#4a5059] hover:border-[#f2b78f]"
              }`}
            >
              {tTopics(`topics.${topic.id}.title`)}
            </button>
          ))}
        </div>
        {draft.topicId === "other" ? (
          <input
            type="text"
            aria-label={t("dialog.otherPlaceholder")}
            value={draft.otherSummary}
            onChange={(event) => booking.setOtherSummary(event.target.value)}
            placeholder={t("dialog.otherPlaceholder")}
            maxLength={INSTANT_BOOKING_TOPIC_MAX}
            className="w-full rounded-lg border border-[#e4e7ea] px-3 py-2 text-sm outline-none focus:border-[#e86f22]"
          />
        ) : null}
      </fieldset>

      <div className="space-y-1">
        <label
          htmlFor={noteId}
          className="text-xs font-semibold text-[#676e78]"
        >
          {t("dialog.note")}
        </label>
        <textarea
          id={noteId}
          value={draft.note}
          onChange={(event) => booking.setNote(event.target.value)}
          placeholder={t("dialog.notePlaceholder")}
          aria-describedby={noteIssue ? `${countId} ${issueId}` : countId}
          aria-invalid={issue === InstantBookingIssue.NoteTooLong}
          rows={4}
          className="w-full resize-none rounded-lg border border-[#e4e7ea] px-3 py-2 text-sm outline-none focus:border-[#e86f22]"
        />
        <p id={countId} className="text-right text-[11px] text-[#858c96]">
          {t("dialog.noteCount", {
            count: booking.noteLength,
            max: INSTANT_BOOKING_NOTE_MAX,
          })}
        </p>
      </div>

      {issue === null ? null : (
        <p
          id={issueId}
          aria-live="polite"
          className={`text-xs ${
            issue === InstantBookingIssue.NoteTooLong
              ? "text-[#d9464b]"
              : "text-[#858c96]"
          }`}
        >
          {t(`dialog.${ISSUE_KEYS[issue]}`)}
        </p>
      )}
      {booking.error ? (
        <p role="alert" className="text-sm text-[#d9464b]">
          {booking.error}
        </p>
      ) : null}
      <p className="text-xs text-[#858c96]">{t("dialog.confirmHint")}</p>

      <div className="flex justify-end gap-2">
        <SecondaryButton onClick={booking.close}>
          {t("dialog.cancel")}
        </SecondaryButton>
        <PrimaryButton
          onClick={booking.submit}
          disabled={issue !== null || booking.isSubmitting}
          describedBy={issue === null ? undefined : issueId}
        >
          {booking.isSubmitting ? t("dialog.submitting") : t("dialog.confirm")}
        </PrimaryButton>
      </div>
    </ModalDialog>
  );
}
