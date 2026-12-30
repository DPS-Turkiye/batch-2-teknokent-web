"use client";

import { Check, ChevronRight, Code } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useRef } from "react";

import { DangerButton } from "@/components/common/danger-button";
import { ModalDialog } from "@/components/common/modal-dialog";
import { SecondaryButton } from "@/components/common/secondary-button";
import { ProgramPastWeeks } from "@/components/startup/program-past-weeks";
import { ProgramUpcomingWeeks } from "@/components/startup/program-upcoming-weeks";
import { ProgramWeekCard } from "@/components/startup/program-week-card";
import {
  StartupPageFrame,
  startupPrimaryActionClass,
} from "@/components/startup/startup-page-frame";
import { WeeklyAttendance } from "@/components/startup/weekly-attendance";
import { useProcessPrograms } from "@/hooks/use-process-programs";
import { useSoftwareDevelopmentCard } from "@/hooks/use-software-development-card";
import { useStartupProcess } from "@/hooks/use-startup-process";
import { ActionItemStatus } from "@/interfaces/action-item";
import {
  StartupStageState,
  type ProcessAssignment,
} from "@/interfaces/startup-process";
import { DOCUMENT_UPLOAD_ACCEPT } from "@/lib/const";
import {
  ASSIGNMENT_STATUS_TONES,
  assignmentSourceKind,
  canReplaceSubmission,
  ChipTone,
  formatRoundRange,
  formatStageRange,
  STAGE_STATE_TONES,
  type PhaseCard,
} from "@/lib/startup-process";
import { calendarDay, formatDateTime, formatDayMonth } from "@/lib/utils";

const cardClass =
  "space-y-3.5 rounded-xl border border-[#e4e7ea] bg-white px-[22px] py-5";
const cardTitleClass =
  "text-[15px] font-semibold leading-[23px] text-[#22262b]";

const CHIP_TONES: Record<ChipTone, string> = {
  [ChipTone.Amber]: "border-[#f2ddbe] bg-[#fef6ec] text-[#a65a15]",
  [ChipTone.Gray]: "border-[#e4e7ea] bg-[#f3f4f6] text-[#676e78]",
  [ChipTone.Green]: "border-[#cbebda] bg-[#eefaf3] text-[#0f7a4d]",
};

const RING_RADIUS = 47;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

function PhaseCardButton({
  card,
  number,
  selected,
  onSelect,
}: {
  card: PhaseCard;
  number: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("startupProcess");
  const label = card.phase.name;
  const count =
    card.total > 0
      ? t("doneCount", { done: card.done, total: card.total })
      : t("noAssignments");
  const completed = card.phase.state === StartupStageState.Completed;
  const current = card.phase.state === StartupStageState.Current;
  const actionTone = selected
    ? "bg-white text-[#e86f22]"
    : completed
      ? "bg-[#eefaf3] text-[#0f7a4d]"
      : "bg-[#f3f4f6] text-[#22262b]";
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-current={current ? "step" : undefined}
      aria-label={`${label} · ${count}`}
      className={`w-full rounded-2xl p-2.5 text-center transition ${selected ? "bg-gradient-to-br from-[#f58a3c] to-[#c9571a] shadow-[0_8px_24px_rgba(232,111,34,0.25)]" : "border border-[#e4e7ea] bg-white hover:border-[#f6c9a5]"}`}
    >
      <span
        className={`flex flex-col items-center gap-3.5 rounded-xl border px-1.5 pb-1.5 pt-2 ${selected ? "border-white/40" : "border-transparent"}`}
      >
        <span className="flex w-full items-center gap-2">
          <span
            className={`grid size-[26px] shrink-0 place-items-center rounded-full text-xs font-medium ${selected ? "bg-white text-[#e86f22]" : "border border-[#e4e7ea] bg-[#f3f4f6] text-[#676e78]"}`}
          >
            {number}
          </span>
          <span
            className={`flex-1 truncate pr-[26px] text-center text-[15px] font-semibold leading-5 ${selected ? "text-white" : "text-[#22262b]"}`}
          >
            {label}
          </span>
        </span>
        <span className="relative grid size-28 place-items-center">
          <svg viewBox="0 0 112 112" className="absolute inset-0 -rotate-90">
            <circle
              cx="56"
              cy="56"
              r={RING_RADIUS}
              fill="none"
              strokeWidth="18"
              className={selected ? "stroke-white/25" : "stroke-[#eceef0]"}
            />
            {card.percent > 0 ? (
              <circle
                cx="56"
                cy="56"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="18"
                strokeDasharray={`${(card.percent / 100) * RING_LENGTH} ${RING_LENGTH}`}
                className={selected ? "stroke-white" : "stroke-[#e86f22]"}
              />
            ) : null}
          </svg>
          <span
            className={`text-[17px] font-semibold ${selected ? "text-white" : "text-[#22262b]"}`}
          >
            {card.percent}%
          </span>
        </span>
        <span
          className={`text-[12.5px] leading-[19px] ${selected ? "text-white/90" : "text-[#676e78]"}`}
        >
          {count}
        </span>
        <span
          className={`flex h-10 w-full items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold ${actionTone}`}
        >
          {completed ? <Check aria-hidden className="size-4" /> : null}
          <span className="flex-1 truncate text-left">
            {t(`action.${card.action}`)}
          </span>
          {completed || current ? null : (
            <ChevronRight aria-hidden className="size-4" />
          )}
        </span>
      </span>
    </button>
  );
}

/** A button-styled file picker; the picked file is handed over and the input cleared for the next pick. */
function FilePickButton({
  label,
  ariaLabel,
  disabled,
  onPick,
}: {
  label: string;
  ariaLabel: string;
  disabled: boolean;
  onPick: (file: File) => void;
}) {
  return (
    <label
      className={`${startupPrimaryActionClass} focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-border-selected ${disabled ? "cursor-default opacity-60" : "cursor-pointer"}`}
    >
      {label}
      <input
        type="file"
        className="sr-only"
        accept={DOCUMENT_UPLOAD_ACCEPT}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onPick(file);
        }}
      />
    </label>
  );
}

function AssignmentRow({
  assignment,
  source,
  focused,
  isUploading,
  isAnyUploading,
  uploadPercent,
  onUpload,
  onReplace,
  onWithdraw,
  onCancelUpload,
  isMarking,
  onMarkDone,
}: {
  assignment: ProcessAssignment;
  source: string;
  /** Opened from a link to this Ödev (home "Yapılacaklar"): scrolled into view and outlined. */
  focused: boolean;
  isUploading: boolean;
  /** Another row's upload is running; only one runs at a time. */
  isAnyUploading: boolean;
  /** The share of this row's upload sent so far, 0–100, while it runs. */
  uploadPercent: number | null;
  onUpload: (file: File) => void;
  onReplace: (file: File) => void;
  onWithdraw: () => void;
  onCancelUpload: () => void;
  isMarking: boolean;
  onMarkDone: () => void;
}) {
  const t = useTranslations("startupProcess");
  const locale = useLocale();
  const tone = ASSIGNMENT_STATUS_TONES[assignment.status];
  const canUpload =
    assignment.status === ActionItemStatus.Open ||
    assignment.status === ActionItemStatus.InProgress;
  const rowRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!focused) return;
    rowRef.current?.scrollIntoView({ block: "center" });
    rowRef.current?.focus({ preventScroll: true });
  }, [focused]);
  const canReplace = canReplaceSubmission(assignment);
  const uploadingLabel =
    uploadPercent === null
      ? t("uploading")
      : t("uploadingPercent", { percent: uploadPercent });
  return (
    <li
      ref={rowRef}
      tabIndex={focused ? -1 : undefined}
      aria-current={focused ? "true" : undefined}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-[10px] border px-4 py-3.5 ${focused ? "border-[#e86f22] ring-2 ring-[#fdebdd]" : "border-[#e4e7ea]"}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <Image src="/startup/done-ring.svg" alt="" width={17} height={17} />
        <div className="min-w-0 space-y-[3px]">
          <p className="text-[13.5px] font-medium leading-5 text-[#22262b]">
            {assignment.title}
          </p>
          {source ? (
            <p className="text-[11.5px] leading-[17px] text-[#676e78]">
              {source}
            </p>
          ) : null}
          {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
          {assignment.description ? (
            <p className="whitespace-pre-line text-[12px] leading-[17px] text-[#858c96]">
              {assignment.description}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {assignment.dueDate ? (
          <span className="text-[11.5px] leading-[17px] text-[#858c96]">
            {t("due", {
              date: formatDayMonth(calendarDay(assignment.dueDate), locale),
            })}
          </span>
        ) : null}
        <span
          className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium leading-[17px] ${CHIP_TONES[tone]}`}
        >
          {t(`assignmentStatus.${assignment.status}`)}
        </span>
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        {canUpload && !assignment.fileRequired ? (
          <button
            type="button"
            onClick={onMarkDone}
            disabled={isMarking}
            className={`${startupPrimaryActionClass} ${isMarking ? "opacity-60" : ""}`}
          >
            {isMarking ? t("markingDone") : t("markDone")}
          </button>
        ) : null}
        {canUpload ? (
          <FilePickButton
            label={
              isUploading
                ? uploadingLabel
                : assignment.fileRequired
                  ? t("upload")
                  : t("uploadOptional")
            }
            ariaLabel={t("uploadLabel", { title: assignment.title })}
            disabled={isAnyUploading}
            onPick={onUpload}
          />
        ) : null}
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        {assignment.status === ActionItemStatus.Completed &&
        assignment.submissionFilename ? (
          <span
            title={assignment.submissionFilename}
            className="max-w-[220px] truncate text-[11.5px] leading-[17px] text-[#676e78]"
          >
            {t("submittedFile", { name: assignment.submissionFilename })}
          </span>
        ) : null}
        {canReplace ? (
          <FilePickButton
            label={isUploading ? uploadingLabel : t("replace")}
            ariaLabel={t("replaceLabel", { title: assignment.title })}
            disabled={isAnyUploading}
            onPick={onReplace}
          />
        ) : null}
        {canReplace ? (
          <button
            type="button"
            onClick={onWithdraw}
            disabled={isAnyUploading}
            aria-label={t("withdrawLabel", { title: assignment.title })}
            className="text-[12px] font-medium text-[#c24135] hover:underline disabled:opacity-60"
          >
            {t("withdraw")}
          </button>
        ) : null}
      </div>
      {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
      {assignment.gradedAt ? (
        <AssignmentGrade
          assignment={assignment}
          gradedAt={assignment.gradedAt}
        />
      ) : null}
      {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
      {isUploading && uploadPercent !== null ? (
        <div className="flex basis-full items-center gap-3">
          <progress
            max={100}
            value={uploadPercent}
            aria-label={t("uploadProgressLabel", { title: assignment.title })}
            className="h-1.5 flex-1 overflow-hidden rounded-full accent-[#e86f22]"
          />
          <button
            type="button"
            onClick={onCancelUpload}
            aria-label={t("cancelUploadLabel", { title: assignment.title })}
            className="text-[12px] font-medium text-[#676e78] hover:text-[#22262b]"
          >
            {t("cancelUpload")}
          </button>
        </div>
      ) : null}
    </li>
  );
}

/** The coordinator's grade on a program Ödev: the score, the note and who gave it when. */
function AssignmentGrade({
  assignment,
  gradedAt,
}: {
  assignment: ProcessAssignment;
  gradedAt: string;
}) {
  const t = useTranslations("startupProcess.grade");
  const locale = useLocale();
  return (
    <div
      role="group"
      aria-label={t("label", { title: assignment.title })}
      className="basis-full space-y-1 rounded-[8px] bg-[#f6f7f8] px-3 py-2.5 text-[12.5px] leading-[18px] text-[#22262b]"
    >
      <p className="font-medium">
        {assignment.gradeScore === null
          ? t("title")
          : t("titleWithScore", { score: assignment.gradeScore })}
      </p>
      {assignment.gradeNote ? (
        <p className="whitespace-pre-line text-[#4a5058]">
          {assignment.gradeNote}
        </p>
      ) : null}
      <p className="text-[11.5px] text-[#858c96]">
        {t("gradedBy", {
          name: assignment.gradedByName ?? t("unknownGrader"),
          date: formatDateTime(gradedAt, locale),
        })}
      </p>
    </div>
  );
}

// TEST UI: placeholder until the design team's screen; replace when it arrives.
function SoftwareDevelopmentCard() {
  const t = useTranslations("startupProcess.softwareDevelopment");
  const locale = useLocale();
  const card = useSoftwareDevelopmentCard();
  if (!card) return null;
  const completed = card.state === StartupStageState.Completed;
  return (
    <section
      aria-labelledby="startup-software-development"
      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e4e7ea] bg-white px-5 py-4"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#fff4ec] text-[#e86f22]">
          <Code aria-hidden className="size-[18px]" />
        </span>
        <div className="min-w-0 space-y-1">
          <h2 id="startup-software-development" className={cardTitleClass}>
            {t("title")}
          </h2>
          <p className="text-[12.5px] leading-[19px] text-[#676e78]">
            {t("body")}
          </p>
          {card.dates ? (
            <p className="text-xs leading-[18px] text-[#858c96]">
              {formatStageRange(card.dates.startsOn, card.dates.endsOn, locale)}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-medium leading-[17px] ${CHIP_TONES[STAGE_STATE_TONES[card.state]]}`}
        >
          {completed ? <Check aria-hidden className="size-3.5" /> : null}
          {t(`state.${card.state}`)}
        </span>
        <Link
          href={card.mentorshipsHref}
          className="text-[12.5px] font-medium leading-[19px] text-[#9e4400] hover:underline"
        >
          {t("link")}
        </Link>
      </div>
    </section>
  );
}

export function StartupProcessView({
  focusAssignmentId = null,
}: {
  /** An Ödev a link points at; Süreç opens on its phase. */
  focusAssignmentId?: string | null;
}) {
  const t = useTranslations("startupProcess");
  const locale = useLocale();
  const process = useStartupProcess(focusAssignmentId);
  const processPrograms = useProcessPrograms();

  if (process.isLoading) {
    return (
      <StartupPageFrame>
        <p className="py-10 text-sm text-[#858c96]">{t("loading")}</p>
      </StartupPageFrame>
    );
  }
  if (process.error) {
    return (
      <StartupPageFrame>
        <p
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {process.error.message}
        </p>
      </StartupPageFrame>
    );
  }

  const round = process.selectedRound;

  return (
    <StartupPageFrame>
      <div className="space-y-5">
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        {processPrograms.isLoading ? (
          <p role="status" className="text-sm text-[#858c96]">
            {t("loading")}
          </p>
        ) : (
          processPrograms.programs.map(({ id, name }) => (
            <Fragment key={id ?? "own"}>
              <div
                data-slot="this-week"
                className="flex flex-col gap-4 lg:flex-row lg:items-start"
              >
                <ProgramWeekCard
                  className="lg:flex-1"
                  programId={id}
                  programName={name}
                />
                <WeeklyAttendance programId={id} programName={name} />
              </div>
              <ProgramUpcomingWeeks programId={id} programName={name} />
              <ProgramPastWeeks programId={id} programName={name} />
            </Fragment>
          ))
        )}
        <SoftwareDevelopmentCard />
        <section aria-label={t("stages")} className="space-y-3">
          {process.hasPhases ? (
            <ol className="grid auto-cols-[minmax(150px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-1">
              {process.phaseCards.map((card, index) => (
                <li key={card.phase.id}>
                  <PhaseCardButton
                    card={card}
                    number={index + 1}
                    selected={card.phase.id === process.selectedPhaseId}
                    onSelect={() => process.selectPhase(card.phase.id)}
                  />
                </li>
              ))}
            </ol>
          ) : (
            /* TEST UI: placeholder until the design team's screen; replace when it arrives. */
            <p className="rounded-xl border border-dashed border-[#e4e7ea] px-4 py-5 text-sm text-[#676e78]">
              {t("noPhases")}
            </p>
          )}
          {process.unphasedCount > 0 ? (
            /* TEST UI: placeholder until the design team's screen; replace when it arrives. */
            <button
              type="button"
              onClick={process.selectUnphased}
              aria-pressed={process.showUnphased}
              className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium ${process.showUnphased ? "border-[#e86f22] bg-[#fff4ec] text-[#9e4400]" : "border-[#e4e7ea] bg-white text-[#22262b]"}`}
            >
              {t("unphased", { count: process.unphasedCount })}
            </button>
          ) : null}
        </section>

        {process.hasPhases && !process.showUnphased ? (
          <section
            aria-label={t("focus")}
            className="space-y-3 rounded-[10px] bg-[#fff4ec] px-6 py-5"
          >
            {round ? (
              <>
                <h2 className="text-xl leading-7 text-[#22262b]">
                  {round.title}
                </h2>
                <div className="flex items-center gap-3 text-[13px] font-medium text-[#22262b]">
                  <span>{round.name}</span>
                  <span className="flex items-center gap-1">
                    <Image
                      src="/startup/calendar-orange.svg"
                      alt=""
                      width={24}
                      height={24}
                    />
                    {formatRoundRange(round.startsOn, round.endsOn, locale)}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-sm text-[#676e78]">{t("noRound")}</p>
            )}
          </section>
        ) : null}

        <section aria-labelledby="startup-assignments" className={cardClass}>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h2 id="startup-assignments" className={cardTitleClass}>
                {process.assignmentsTitle}
              </h2>
              <p className="text-[12.5px] leading-[19px] text-[#676e78]">
                {t("assignmentsHint")}
              </p>
            </div>
            {process.hasPhases && process.totalAssignments > 0 ? (
              <button
                type="button"
                onClick={process.toggleShowAll}
                aria-pressed={process.showAll}
                className="shrink-0 text-[12.5px] font-medium leading-[19px] text-[#9e4400] hover:underline"
              >
                {process.showAll
                  ? t("thisStage")
                  : t("all", { count: process.totalAssignments })}
              </button>
            ) : null}
          </div>
          {process.assignments.length === 0 ? (
            <p className="text-sm text-[#858c96]">{t("stageEmpty")}</p>
          ) : (
            <ul className="space-y-3">
              {process.assignments.map((assignment) => (
                <AssignmentRow
                  key={assignment.id}
                  assignment={assignment}
                  source={[
                    assignment.createdByName,
                    t(
                      `source.${assignmentSourceKind(assignment.createdByRole)}`,
                    ),
                    process.roundName(assignment.roundId),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  focused={process.focusedAssignmentId === assignment.id}
                  isUploading={process.uploadingAssignmentId === assignment.id}
                  isAnyUploading={process.isAnyUploading}
                  uploadPercent={
                    process.uploadingAssignmentId === assignment.id
                      ? process.uploadPercent
                      : null
                  }
                  onUpload={(file) =>
                    process.uploadAssignment(assignment.id, file)
                  }
                  onReplace={(file) =>
                    process.replaceSubmission(assignment.id, file)
                  }
                  onWithdraw={() => process.askWithdraw(assignment.id)}
                  onCancelUpload={process.cancelUpload}
                  isMarking={process.markingAssignmentId === assignment.id}
                  onMarkDone={() => process.markDone(assignment.id)}
                />
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="startup-completed-stages"
          className={cardClass}
        >
          <h2 id="startup-completed-stages" className={cardTitleClass}>
            {t("completedStages")}
          </h2>
          {process.completedPhases.length === 0 ? (
            <p className="text-sm text-[#858c96]">{t("noCompleted")}</p>
          ) : (
            <ul className="space-y-3">
              {process.completedPhases.map((row) => (
                <li
                  key={row.phase.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e4e7ea] bg-[#f8f9fa] px-3.5 py-3"
                >
                  <span className="flex items-center gap-2.5 text-[13px] font-medium leading-5 text-[#4a5059]">
                    <Image
                      src="/startup/done-ring.svg"
                      alt=""
                      width={16}
                      height={16}
                    />
                    {row.phase.name}
                  </span>
                  <span className="flex gap-5 text-xs leading-[18px] text-[#858c96]">
                    {row.phase.startDate && row.phase.endDate ? (
                      <span>
                        {formatStageRange(
                          row.phase.startDate,
                          row.phase.endDate,
                          locale,
                        )}
                      </span>
                    ) : null}
                    <span>
                      {t("completedCount", { count: row.completedAssignments })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {process.withdrawTarget ? (
        <WithdrawDialog
          filename={process.withdrawTarget.submissionFilename ?? ""}
          isWithdrawing={process.isWithdrawing}
          onConfirm={process.confirmWithdraw}
          onCancel={process.cancelWithdraw}
        />
      ) : null}
    </StartupPageFrame>
  );
}

// TEST UI: placeholder until the design team's screen; replace when it arrives.
function WithdrawDialog({
  filename,
  isWithdrawing,
  onConfirm,
  onCancel,
}: {
  filename: string;
  isWithdrawing: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("startupProcess");
  return (
    <ModalDialog labelledBy="withdraw-submission-title" onClose={onCancel}>
      <h2
        id="withdraw-submission-title"
        className="text-base font-semibold text-[#22262b]"
      >
        {t("withdrawTitle")}
      </h2>
      <p className="text-sm text-[#515861]">
        {t("withdrawBody", { name: filename })}
      </p>
      <div className="flex justify-end gap-2">
        <SecondaryButton onClick={onCancel} disabled={isWithdrawing}>
          {t("withdrawKeep")}
        </SecondaryButton>
        <DangerButton onClick={onConfirm} disabled={isWithdrawing}>
          {isWithdrawing ? t("withdrawing") : t("withdrawConfirm")}
        </DangerButton>
      </div>
    </ModalDialog>
  );
}
