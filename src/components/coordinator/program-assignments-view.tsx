// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import {
  EmptyNote,
  OutlineButton,
  Panel,
  QueryNotice,
  SolidButton,
  StatusChip,
} from "@/components/admin/admin-ui";
import { ProgramAssignmentDeleteDialog } from "@/components/coordinator/program-assignment-delete-dialog";
import { ProgramAssignmentEditDialog } from "@/components/coordinator/program-assignment-edit-dialog";
import { ProgramAssignmentGradeDialog } from "@/components/coordinator/program-assignment-grade-dialog";
import { ProgramDetailFrame } from "@/components/coordinator/program-detail-frame";
import { useProgramAssignmentDelete } from "@/hooks/use-program-assignment-delete";
import { useProgramAssignmentEdit } from "@/hooks/use-program-assignment-edit";
import { useProgramAssignmentGrade } from "@/hooks/use-program-assignment-grade";
import {
  useProgramAssignments,
  type ProgramAssignments,
} from "@/hooks/use-program-assignments";
import {
  ProgramLifecycle,
  type ProgramPhase,
} from "@/interfaces/coordinator-program";
import type {
  ProgramAssignment,
  ProgramAssignmentTeam,
} from "@/interfaces/program-assignment";
import { ProgramTab } from "@/lib/coordinator-program-detail";
import { isGraded } from "@/lib/program-assignment-grade";
import { SUBMISSION_STATE_TONES } from "@/lib/program-assignments";
import { calendarDay, formatDateTime, formatDayMonth } from "@/lib/utils";

const FIELD =
  "h-10 w-full rounded-xl border border-[#e9ecef] px-3 text-[13.5px] text-[#22262b] outline-none focus:border-[#22262b]";

export function ProgramAssignmentsView({ programId }: { programId: string }) {
  return (
    <ProgramDetailFrame programId={programId} tab={ProgramTab.Assignments}>
      {(detail) => (
        <AssignmentsBody
          programId={programId}
          phases={detail.program.phases}
          archived={detail.program.lifecycle === ProgramLifecycle.Completed}
        />
      )}
    </ProgramDetailFrame>
  );
}

function AssignmentsBody({
  programId,
  phases,
  archived,
}: {
  programId: string;
  phases: ProgramPhase[];
  archived: boolean;
}) {
  const t = useTranslations("programAssignments");
  const assignments = useProgramAssignments(programId);
  const edit = useProgramAssignmentEdit(programId);
  const remove = useProgramAssignmentDelete(programId, assignments.assignments);
  const grade = useProgramAssignmentGrade(programId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[20px] font-semibold text-[#22262b]">
            {t("title")}
          </h2>
          <p className="text-[13.5px] text-[#676e78]">{t("hint")}</p>
        </div>
        {archived || assignments.formOpen ? null : (
          <button
            type="button"
            onClick={assignments.openForm}
            className="inline-flex items-center gap-2 self-start rounded-full bg-[#22262b] px-4 py-2.5 text-[13.5px] font-medium text-white"
          >
            <Plus aria-hidden className="size-4" />
            {t("give")}
          </button>
        )}
      </div>

      {assignments.formOpen ? (
        <AssignmentForm assignments={assignments} phases={phases} />
      ) : null}

      {assignments.isLoading || assignments.error ? (
        <QueryNotice
          isLoading={assignments.isLoading}
          error={assignments.error}
        />
      ) : assignments.assignments.length === 0 ? (
        <EmptyNote>{t("empty")}</EmptyNote>
      ) : (
        <ul className="space-y-3">
          {assignments.assignments.map((assignment) => (
            <AssignmentCard
              key={assignment.id}
              assignment={assignment}
              phaseName={assignments.phaseName(phases, assignment.phaseId)}
              expanded={assignments.expandedId === assignment.id}
              onToggle={() => assignments.toggle(assignment.id)}
              onOpenSubmission={assignments.openSubmission}
              onEdit={archived ? null : () => edit.start(assignment)}
              onDelete={archived ? null : () => remove.start(assignment)}
              onGrade={(team) => grade.start(assignment, team)}
            />
          ))}
        </ul>
      )}
      <ProgramAssignmentEditDialog edit={edit} />
      <ProgramAssignmentDeleteDialog remove={remove} />
      <ProgramAssignmentGradeDialog grade={grade} />
    </div>
  );
}

function AssignmentForm({
  assignments,
  phases,
}: {
  assignments: ProgramAssignments;
  phases: ProgramPhase[];
}) {
  const t = useTranslations("programAssignments");
  const id = useId();
  const { draft, setField } = assignments;
  return (
    <Panel>
      <form
        className="space-y-4 p-5"
        aria-label={t("formLabel")}
        onSubmit={(event) => {
          event.preventDefault();
          assignments.submit();
        }}
      >
        <p className="text-[13px] text-[#676e78]">{t("allTeams")}</p>
        <label className="block space-y-1.5" htmlFor={`${id}-title`}>
          <span className="text-[13px] font-medium text-[#22262b]">
            {t("fields.title")}
          </span>
          <input
            id={`${id}-title`}
            className={FIELD}
            value={draft.title}
            onChange={(event) => setField("title", event.target.value)}
          />
        </label>
        <label className="block space-y-1.5" htmlFor={`${id}-description`}>
          <span className="text-[13px] font-medium text-[#22262b]">
            {t("fields.description")}
          </span>
          <textarea
            id={`${id}-description`}
            rows={4}
            className="w-full rounded-xl border border-[#e9ecef] px-3 py-2 text-[13.5px] text-[#22262b] outline-none focus:border-[#22262b]"
            value={draft.description}
            onChange={(event) => setField("description", event.target.value)}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5" htmlFor={`${id}-due`}>
            <span className="text-[13px] font-medium text-[#22262b]">
              {t("fields.dueDate")}
            </span>
            <input
              id={`${id}-due`}
              type="date"
              min={assignments.today}
              className={FIELD}
              value={draft.dueDate}
              onChange={(event) => setField("dueDate", event.target.value)}
            />
          </label>
          {phases.length > 0 ? (
            <label className="block space-y-1.5" htmlFor={`${id}-phase`}>
              <span className="text-[13px] font-medium text-[#22262b]">
                {t("fields.phase")}
              </span>
              <select
                id={`${id}-phase`}
                className={FIELD}
                value={draft.phaseId}
                onChange={(event) => setField("phaseId", event.target.value)}
              >
                <option value="">{t("fields.noPhase")}</option>
                {phases.map((phase) => (
                  <option key={phase.id} value={phase.id}>
                    {phase.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
        <label className="flex items-center gap-2 text-[13.5px] text-[#22262b]">
          <input
            type="checkbox"
            checked={draft.fileRequired}
            onChange={(event) => setField("fileRequired", event.target.checked)}
          />
          {t("fields.fileRequired")}
        </label>
        {assignments.problem ? (
          <p role="alert" className="text-[13px] text-[#d9464b]">
            {t(`problems.${assignments.problem}`)}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <OutlineButton onClick={assignments.closeForm}>
            {t("cancel")}
          </OutlineButton>
          <SolidButton type="submit" disabled={!assignments.canSubmit}>
            {assignments.submitting ? t("sending") : t("send")}
          </SolidButton>
        </div>
      </form>
    </Panel>
  );
}

function AssignmentCard({
  assignment,
  phaseName,
  expanded,
  onToggle,
  onOpenSubmission,
  onEdit,
  onDelete,
  onGrade,
}: {
  assignment: ProgramAssignment;
  phaseName: string | null;
  expanded: boolean;
  onToggle: () => void;
  onOpenSubmission: (documentId: string) => void;
  /** Null once the program is archived: its Ödevler can no longer be edited. */
  onEdit: (() => void) | null;
  /** Null once the program is archived, as with Düzenle. */
  onDelete: (() => void) | null;
  /** Grading stays open in an archived program. */
  onGrade: (team: ProgramAssignmentTeam) => void;
}) {
  const t = useTranslations("programAssignments");
  const locale = useLocale();
  const panelId = useId();
  const meta = [
    assignment.dueDate
      ? t("due", {
          date: formatDayMonth(calendarDay(assignment.dueDate), locale),
        })
      : t("noDue"),
    phaseName,
    assignment.fileRequired ? t("fileRequired") : null,
    assignment.createdByName,
  ].filter(Boolean);
  return (
    <li className="rounded-2xl border border-[#e9ecef] bg-white">
      <div className="flex items-start">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={panelId}
          className="flex min-w-0 flex-1 items-start justify-between gap-3 px-5 py-4 text-left"
        >
          <span className="min-w-0 space-y-1">
            <span className="block text-[14.5px] font-medium text-[#22262b]">
              {assignment.title}
            </span>
            <span className="block text-[12.5px] text-[#858c96]">
              {meta.join(" · ")}
            </span>
            <span className="block text-[12.5px] text-[#676e78]">
              {t("summary", {
                submitted: assignment.submittedCount,
                late: assignment.lateCount,
                overdue: assignment.overdueCount,
                open: assignment.openCount,
              })}
            </span>
          </span>
          {expanded ? (
            <ChevronDown aria-hidden className="mt-1 size-4 shrink-0" />
          ) : (
            <ChevronRight aria-hidden className="mt-1 size-4 shrink-0" />
          )}
        </button>
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            aria-label={t("editLabel", { title: assignment.title })}
            className="mt-3 mr-2 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#e9ecef] px-3 py-1.5 text-[12.5px] font-medium text-[#22262b]"
          >
            <Pencil aria-hidden className="size-3.5" />
            {t("edit")}
          </button>
        ) : null}
        {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
        {onDelete ? (
          <button
            type="button"
            onClick={onDelete}
            aria-label={t("deleteLabel", { title: assignment.title })}
            className="mt-3 mr-4 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#e9ecef] px-3 py-1.5 text-[12.5px] font-medium text-[#d9464b]"
          >
            <Trash2 aria-hidden className="size-3.5" />
            {t("delete")}
          </button>
        ) : null}
      </div>
      {expanded ? (
        <div
          id={panelId}
          className="space-y-3 border-t border-[#e9ecef] px-5 py-4"
        >
          {assignment.description ? (
            <p className="whitespace-pre-line text-[13px] text-[#676e78]">
              {assignment.description}
            </p>
          ) : null}
          {assignment.teams.length === 0 ? (
            <EmptyNote>{t("noTeams")}</EmptyNote>
          ) : (
            <ul className="divide-y divide-[#f1f3f5]">
              {assignment.teams.map((team) => (
                <li
                  key={team.assignmentId}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <span className="min-w-0 space-y-1">
                    <span className="block text-[13.5px] text-[#22262b]">
                      {team.organizationName}
                    </span>
                    {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
                    <TeamGrade team={team} />
                  </span>
                  <span className="flex flex-wrap items-center gap-2.5">
                    {team.submittedAt ? (
                      <span className="text-[12px] text-[#858c96]">
                        {formatDateTime(team.submittedAt, locale)}
                      </span>
                    ) : null}
                    {team.documentId ? (
                      <SubmissionLink
                        documentId={team.documentId}
                        label={team.filename ?? t("openFile")}
                        ariaLabel={t("openFileLabel", {
                          team: team.organizationName,
                        })}
                        onOpen={onOpenSubmission}
                      />
                    ) : null}
                    <StatusChip tone={SUBMISSION_STATE_TONES[team.state]}>
                      {t(`state.${team.state}`)}
                    </StatusChip>
                    {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
                    <button
                      type="button"
                      onClick={() => onGrade(team)}
                      aria-label={t(
                        isGraded(team)
                          ? "grade.editLabel"
                          : "grade.actionLabel",
                        { team: team.organizationName },
                      )}
                      className="rounded-full border border-[#e9ecef] px-3 py-1 text-[12.5px] font-medium text-[#22262b]"
                    >
                      {t(isGraded(team) ? "grade.edit" : "grade.action")}
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </li>
  );
}

/** The team's grade under its name: the score, the note and who gave it; nothing before it is graded. */
function TeamGrade({ team }: { team: ProgramAssignmentTeam }) {
  const t = useTranslations("programAssignments.grade");
  const locale = useLocale();
  if (!isGraded(team)) return null;
  return (
    <span className="block space-y-0.5 text-[12.5px] text-[#676e78]">
      <span className="block font-medium text-[#22262b]">
        {team.gradeScore === null
          ? t("noteOnly")
          : t("scoreOutOf", { score: team.gradeScore })}
      </span>
      {team.gradeNote ? (
        <span className="block whitespace-pre-line">{team.gradeNote}</span>
      ) : null}
      {team.gradedAt ? (
        <span className="block text-[12px] text-[#858c96]">
          {t("gradedBy", {
            name: team.gradedByName ?? t("unknownGrader"),
            date: formatDateTime(team.gradedAt, locale),
          })}
        </span>
      ) : null}
    </span>
  );
}

function SubmissionLink({
  documentId,
  label,
  ariaLabel,
  onOpen,
}: {
  documentId: string;
  label: string;
  ariaLabel: string;
  onOpen: (documentId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(documentId)}
      aria-label={ariaLabel}
      className="text-[12.5px] font-medium text-[#1583d6] underline"
    >
      {label}
    </button>
  );
}
