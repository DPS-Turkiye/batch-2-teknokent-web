"use client";

import { ChevronDown, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";

import { TranscribeRequestedField } from "@/components/meetings/transcribe-requested-field";
import { CreateMeetingReview } from "@/components/mentor-dashboard/create-meeting-review";
import {
  DocumentRequestTitleEditor,
  normalizeDocumentTitles,
  titlesOf,
  type DocumentTitleRow,
} from "@/components/mentorships/document-request-title-editor";
import { useCreateMeetingReview } from "@/hooks/use-create-meeting-review";
import type {
  CreateMeetingBatch,
  CreateMeetingRecipient,
} from "@/interfaces/meeting";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import type { Program } from "@/interfaces/program";
import type { RegularMentorship } from "@/interfaces/regular-mentorship";
import { shortWeekday, timeLabel, upcomingHourColumns } from "@/lib/calendar";
import { parseGoogleMeetLink } from "@/lib/google-calendar";
import { meetingDurationOptions } from "@/lib/meeting-duration";
import {
  groupMeetingTargets,
  meetingRecipient,
  meetingTargetLabel,
  type MeetingTarget,
} from "@/lib/meeting-targets";

function StartupCard({
  target,
  selected,
  onSelect,
}: {
  target: MeetingTarget;
  selected: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("mentorCalendar.create");
  return (
    <label
      className={`flex cursor-pointer flex-col rounded-xl border px-3 py-2 transition ${
        selected
          ? "border-[var(--ms-accent,#e86f22)] bg-[var(--ms-accent-soft,#fdebdd)]"
          : "border-[#c7dcf3] bg-white hover:border-[#8fbdea]"
      }`}
    >
      <input
        type="checkbox"
        name="meeting-startup"
        value={target.key}
        checked={selected}
        onChange={onSelect}
        className="sr-only"
      />
      <span
        className={`truncate text-[13px] font-semibold ${
          selected ? "text-[#22262b]" : "text-[#5f7c9a]"
        }`}
      >
        {meetingTargetLabel(target)}
      </span>
      <span className="mt-0.5 truncate text-[11px] text-[#8aa2b8]">
        {target.daysPerWeek
          ? t("regularSubtitle", { count: target.daysPerWeek })
          : target.subtitle}
      </span>
    </label>
  );
}

export function CreateMeetingDialog({
  mentorName,
  mentorships,
  programs,
  regularMentorships = [],
  onClose,
  onSubmit,
  isSaving,
  error,
  startAt,
  durationMinutes,
  recipient,
}: {
  mentorName: string;
  mentorships: MentorshipRequest[];
  programs: Program[];
  regularMentorships?: RegularMentorship[];
  onClose: () => void;
  onSubmit: (input: CreateMeetingBatch) => Promise<void>;
  isSaving: boolean;
  error?: Error | null;
  startAt: Date | null;
  /** The clicked slot's length, or the mentor's default; the mentor can change it here. */
  durationMinutes: number;
  /** Set when the meeting is planned from one person's chat: it is with them, so there is nobody to pick. */
  recipient?: { mentorshipRequestId: string; label: string };
}) {
  const t = useTranslations("mentorCalendar.create");
  const locale = useLocale();
  const grouped = useMemo(
    () => groupMeetingTargets(mentorships, programs, regularMentorships),
    [mentorships, programs, regularMentorships],
  );
  const allTargets = useMemo(
    () => [
      ...grouped.byProgram.flatMap((group) => group.items),
      ...grouped.regular,
    ],
    [grouped],
  );
  const hasTargets = Boolean(recipient) || allTargets.length > 0;
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const review = useCreateMeetingReview(onSubmit);
  // A failed send stays with the review it belongs to; going back starts the form clean.
  const [dismissedError, setDismissedError] = useState<Error | null>(null);
  const sendButton = useRef<HTMLButtonElement>(null);
  const formError = error && error !== dismissedError ? error : null;

  function goBack() {
    setDismissedError(error ?? null);
    review.back();
    // The review's buttons leave the page with it; focus returns to where the mentor pressed send.
    requestAnimationFrame(() => sendButton.current?.focus());
  }
  const [slotIso, setSlotIso] = useState("");
  const [openProgramId, setOpenProgramId] = useState(
    grouped.byProgram[0]?.program.id ?? "",
  );
  const [agenda, setAgenda] = useState(
    t("defaultAgenda", { name: mentorName }),
  );
  const [manualMeetLink, setManualMeetLink] = useState("");
  const [linkError, setLinkError] = useState("");
  const [transcribeRequested, setTranscribeRequested] = useState(false);
  const [documentTitles, setDocumentTitles] = useState<DocumentTitleRow[]>([]);
  // Unset until the mentor picks one, so a default that loads late still applies.
  const [chosenDuration, setChosenDuration] = useState<number | null>(null);
  const duration = chosenDuration ?? durationMinutes;

  const columns = useMemo(() => upcomingHourColumns(), []);
  const scheduledAt = startAt ?? (slotIso ? new Date(slotIso) : null);
  const recipients: CreateMeetingRecipient[] = recipient
    ? [{ mentorshipRequestId: recipient.mentorshipRequestId }]
    : allTargets
        .filter((target) => selectedKeys.includes(target.key))
        .map(meetingRecipient);
  const canSubmit =
    recipients.length > 0 &&
    Boolean(scheduledAt) &&
    !isSaving &&
    !review.isChecking;

  function toggleStartup(key: string) {
    setSelectedKeys((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key],
    );
  }

  function toggleProgram(keys: string[]) {
    setSelectedKeys((current) => {
      const allOn = keys.every((key) => current.includes(key));
      if (allOn) return current.filter((key) => !keys.includes(key));
      return [...new Set([...current, ...keys])];
    });
  }

  function reviewBatch(meetLink?: string) {
    if (!scheduledAt) return;
    const uniqueRecipients = new Map<string, CreateMeetingRecipient>();
    for (const team of recipients) {
      const dedupeKey =
        team.mentorshipRequestId ??
        `${team.programId ?? ""}:${team.organizationId ?? ""}`;
      uniqueRecipients.set(dedupeKey, team);
    }
    review.start({
      scheduledAt: scheduledAt.toISOString(),
      durationMinutes: duration,
      agenda,
      meetLink,
      transcribeRequested,
      requestedDocuments: normalizeDocumentTitles(titlesOf(documentTitles)),
      recipients: [...uniqueRecipients.values()],
    });
  }

  function handleSubmit() {
    if (!scheduledAt || recipients.length === 0) return;
    const pasted = manualMeetLink.trim();
    if (pasted) {
      const parsed = parseGoogleMeetLink(pasted);
      if (!parsed) {
        setLinkError(t("invalidLink"));
        return;
      }
      setLinkError("");
      reviewBatch(parsed);
      return;
    }
    setLinkError("");
    reviewBatch();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("label")}
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
    >
      <div className="max-h-[94vh] w-full max-w-[720px] overflow-y-auto rounded-2xl bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-bold text-[#22262b]">{t("title")}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-full text-[#858c96] hover:bg-[#f1f2f4]"
          >
            <X className="size-4" />
          </button>
        </div>

        {!hasTargets ? (
          <p className="mt-4 text-sm text-[#676e78]">{t("noTargets")}</p>
        ) : review.preview ? (
          <CreateMeetingReview
            preview={review.preview}
            durationMinutes={duration}
            copyTo={review.copyTo}
            onToggleMentor={review.toggleMentor}
            isSaving={isSaving}
            error={formError}
            onBack={goBack}
            onConfirm={() => void review.confirm()}
          />
        ) : (
          <>
            {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
            {recipient ? (
              <p className="mt-4 rounded-xl border border-[var(--ms-accent,#e86f22)] bg-[var(--ms-accent-soft,#fdebdd)] px-3 py-2 text-[13px] font-semibold text-[#22262b]">
                {recipient.label}
              </p>
            ) : null}
            {grouped.byProgram.length > 0 ? (
              <section className="mt-4">
                <h3 className="text-sm font-bold text-[#22262b]">
                  {t("myPrograms")}
                </h3>
                <div className="mt-2">
                  {grouped.byProgram.map((group) => {
                    const keys = group.items.map((item) => item.key);
                    const open = openProgramId === group.program.id;
                    const selected =
                      keys.length > 0 &&
                      keys.every((key) => selectedKeys.includes(key));
                    return (
                      <div
                        key={group.program.id}
                        className="border-b border-[#e4e7ea]"
                      >
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              toggleProgram(keys);
                              setOpenProgramId(group.program.id);
                            }}
                            className={`min-w-0 flex-1 py-2.5 text-left text-sm font-semibold ${
                              selected
                                ? "text-[var(--ms-accent,#e86f22)]"
                                : "text-[#22262b]"
                            }`}
                          >
                            {group.program.name}
                          </button>
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-label={t("showStartups", {
                              program: group.program.name,
                            })}
                            onClick={() =>
                              setOpenProgramId(open ? "" : group.program.id)
                            }
                            className="grid size-8 shrink-0 place-items-center text-[#858c96]"
                          >
                            <ChevronDown
                              className={`size-4 transition ${open ? "rotate-180" : ""}`}
                            />
                          </button>
                        </div>
                        {open ? (
                          <div className="grid grid-cols-3 gap-2 pb-3">
                            {group.items.map((target) => (
                              <StartupCard
                                key={target.key}
                                target={target}
                                selected={selectedKeys.includes(target.key)}
                                onSelect={() => toggleStartup(target.key)}
                              />
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {grouped.regular.length > 0 ? (
              <section className="mt-5">
                <h3 className="text-sm font-bold text-[#22262b]">
                  {t("regular")}
                </h3>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {grouped.regular.map((target) => (
                    <StartupCard
                      key={target.key}
                      target={target}
                      selected={selectedKeys.includes(target.key)}
                      onSelect={() => toggleStartup(target.key)}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {startAt ? null : (
              <>
                <h3 className="mt-5 text-base font-bold text-[#22262b]">
                  {t("pickDate")}
                </h3>
                <div className="mt-2 rounded-xl border border-[#e4e7ea] p-3">
                  <p className="text-[11px] text-[#858c96]">{t("nextDays")}</p>
                  <div className="mt-2 grid grid-cols-5 gap-1.5">
                    {columns.map((column) => (
                      <div key={column.key} className="min-w-0">
                        <p className="truncate text-center text-[11px] text-[#676e78]">
                          {`${column.day.getDate()} ${shortWeekday(column.day, locale)}`}
                        </p>
                        <div className="mt-1.5 space-y-1.5">
                          {column.slots.map((slot) => {
                            const iso = slot.toISOString();
                            const picked = slotIso === iso;
                            return (
                              <button
                                key={iso}
                                type="button"
                                onClick={() => setSlotIso(iso)}
                                aria-pressed={picked}
                                className={`w-full rounded-md border py-1 text-[11px] font-medium transition ${
                                  picked
                                    ? "border-[var(--ms-accent,#e86f22)] bg-[var(--ms-accent,#e86f22)] text-white"
                                    : "border-[#c7dcf3] bg-white text-[#2f7ff0] hover:border-[#8fbdea]"
                                }`}
                              >
                                {timeLabel(iso, locale)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#858c96]">
                    <span className="size-1.5 rounded-full bg-[var(--ms-accent,#e86f22)]" />
                    {t("pickable")}
                  </p>
                </div>
              </>
            )}

            {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
            <div className="mt-4">
              <label className="block text-sm font-semibold text-[#22262b]">
                {t("duration")}
                <select
                  value={duration}
                  onChange={(event) =>
                    setChosenDuration(Number(event.target.value))
                  }
                  className="mt-1 block w-full rounded-lg border border-[#e4e7ea] bg-white px-2 py-1.5 text-sm font-normal text-[#22262b] outline-none focus:border-[var(--ms-accent,#e86f22)]"
                >
                  {meetingDurationOptions(durationMinutes).map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {t("durationOption", { count: minutes })}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-4 rounded-xl border border-[#e4e7ea] p-3">
              <label className="block text-sm font-semibold text-[#22262b]">
                {t("summary")}
                <textarea
                  value={agenda}
                  onChange={(event) => setAgenda(event.target.value)}
                  rows={3}
                  className="mt-2 w-full resize-y rounded-lg border border-[#e4e7ea] px-2 py-1.5 text-sm font-normal text-[#22262b] outline-none focus:border-[var(--ms-accent,#e86f22)]"
                />
              </label>
            </div>

            {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
            <div className="mt-4">
              <label className="block text-sm font-semibold text-[#22262b]">
                {t("meetLink")}
                <input
                  type="url"
                  value={manualMeetLink}
                  onChange={(event) => {
                    setManualMeetLink(event.target.value);
                    setLinkError("");
                  }}
                  aria-invalid={Boolean(linkError)}
                  aria-describedby={
                    linkError
                      ? "create-meeting-link-hint create-meeting-link-error"
                      : "create-meeting-link-hint"
                  }
                  placeholder="https://meet.google.com/xxx-yyyy-zzz"
                  className="mt-1 w-full rounded-lg border border-[#e4e7ea] px-2 py-1.5 text-sm font-normal text-[#22262b] outline-none focus:border-[var(--ms-accent,#e86f22)]"
                />
              </label>
              <p
                id="create-meeting-link-hint"
                className="mt-1 text-[11px] text-[#858c96]"
              >
                {t("meetLinkHint")}
              </p>
              {linkError ? (
                <p
                  id="create-meeting-link-error"
                  role="alert"
                  className="mt-1 text-xs text-[#b42318]"
                >
                  {linkError}
                </p>
              ) : null}
            </div>

            {formError ? (
              <p
                role="alert"
                className="mt-3 rounded-lg bg-[#fdeaea] px-3 py-2 text-xs text-[#b42318]"
              >
                {formError.message}
              </p>
            ) : null}
            {review.error ? (
              <p
                role="alert"
                className="mt-3 rounded-lg bg-[#fdeaea] px-3 py-2 text-xs text-[#b42318]"
              >
                {review.error}
              </p>
            ) : null}

            <TranscribeRequestedField
              checked={transcribeRequested}
              onChange={setTranscribeRequested}
            />

            <DocumentRequestTitleEditor
              rows={documentTitles}
              onChange={setDocumentTitles}
              disabled={isSaving}
            />

            <button
              ref={sendButton}
              type="button"
              disabled={!canSubmit}
              onClick={handleSubmit}
              aria-busy={review.isChecking}
              className="mt-4 w-full rounded-xl bg-[var(--ms-accent,#e86f22)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ms-accent-hover,#ce5e19)] disabled:opacity-60"
            >
              {review.isChecking ? t("review.checking") : t("send")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
