// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import {
  AdminOverlay,
  OutlineButton,
  SolidButton,
} from "@/components/admin/admin-ui";
import type { ProgramAssignmentGrade } from "@/hooks/use-program-assignment-grade";
import {
  MAX_GRADE_NOTE,
  MAX_GRADE_SCORE,
} from "@/lib/program-assignment-grade";

/** "Değerlendir" on one team's copy of a program Ödev: a score, a note, or both. */
export function ProgramAssignmentGradeDialog({
  grade,
}: {
  grade: ProgramAssignmentGrade;
}) {
  const t = useTranslations("programAssignments.grade");
  const id = useId();
  const { draft } = grade;
  if (!draft || grade.teamName === null || grade.assignmentTitle === null) {
    return null;
  }
  const title = grade.regrade ? t("editTitle") : t("title");
  const describedBy = grade.problem ? `${id}-problem` : undefined;
  return (
    <AdminOverlay label={title} onClose={grade.cancel}>
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-[560px] rounded-[28px] bg-white p-7 shadow-[0px_16px_48px_0px_rgba(33,38,43,0.14)]"
      >
        <form
          aria-label={title}
          onSubmit={(event) => {
            event.preventDefault();
            grade.save();
          }}
          className="space-y-4"
        >
          <div className="space-y-1">
            <h2 className="text-[20px] font-semibold text-[#22262b]">
              {title}
            </h2>
            <p className="text-[13.5px] font-medium text-[#22262b]">
              {t("subject", {
                team: grade.teamName,
                assignment: grade.assignmentTitle,
              })}
            </p>
            <p id={`${id}-hint`} className="text-[13px] text-[#676e78]">
              {t("hint")}
            </p>
          </div>
          <label className="block space-y-1.5" htmlFor={`${id}-score`}>
            <span className="text-[13px] font-medium text-[#22262b]">
              {t("score", { max: MAX_GRADE_SCORE })}
            </span>
            <input
              id={`${id}-score`}
              // A number input reports "" for half-typed text ("-", "8e"), which would read as a cleared score.
              type="text"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              aria-describedby={[`${id}-hint`, describedBy]
                .filter(Boolean)
                .join(" ")}
              aria-invalid={grade.problem ? true : undefined}
              className="h-10 w-32 rounded-xl border border-[#e9ecef] px-3 text-[13.5px] text-[#22262b] outline-none focus:border-[#22262b]"
              value={draft.score}
              onChange={(event) => grade.setScore(event.target.value)}
            />
          </label>
          <div className="space-y-1.5">
            <label className="block space-y-1.5" htmlFor={`${id}-note`}>
              <span className="text-[13px] font-medium text-[#22262b]">
                {t("note")}
              </span>
              <textarea
                id={`${id}-note`}
                rows={5}
                aria-describedby={`${id}-count`}
                className="w-full rounded-xl border border-[#e9ecef] px-3 py-2 text-[13.5px] text-[#22262b] outline-none focus:border-[#22262b]"
                value={draft.note}
                onChange={(event) => grade.setNote(event.target.value)}
              />
            </label>
            <p
              id={`${id}-count`}
              className="text-right text-[12px] text-[#858c96]"
            >
              {t("noteCount", { count: grade.noteLength, max: MAX_GRADE_NOTE })}
            </p>
          </div>
          {grade.problem ? (
            <p
              id={`${id}-problem`}
              role="alert"
              className="text-[13px] text-[#d9464b]"
            >
              {t(`problems.${grade.problem}`)}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <OutlineButton onClick={grade.cancel}>{t("cancel")}</OutlineButton>
            <SolidButton type="submit" disabled={!grade.canSave}>
              {grade.saving ? t("saving") : t("save")}
            </SolidButton>
          </div>
        </form>
      </div>
    </AdminOverlay>
  );
}
