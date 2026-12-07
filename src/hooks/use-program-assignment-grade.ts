"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { PROGRAM_ASSIGNMENTS_QUERY_KEY } from "@/hooks/use-program-assignments";
import type {
  ProgramAssignment,
  ProgramAssignmentTeam,
} from "@/interfaces/program-assignment";
import { ToastTone } from "@/interfaces/toast";
import { gradeProgramAssignment } from "@/lib/client/program-assignments";
import {
  gradeDraftOf,
  gradeDraftProblem,
  GradeDraftProblem,
  gradeDraftUnchanged,
  gradeInput,
  isGraded,
  MAX_GRADE_NOTE,
  type GradeDraft,
} from "@/lib/program-assignment-grade";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

type Grading = {
  assignment: ProgramAssignment;
  team: ProgramAssignmentTeam;
  draft: GradeDraft;
};

/**
 * Program › Ödevler › "Değerlendir": a score from 0 to 100, a note, or both on one team's copy. The team sees it
 * as soon as it is saved and is told; a later save replaces it and tells them again.
 */
export function useProgramAssignmentGrade(programId: string) {
  const t = useTranslations("programAssignments.grade");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [grading, setGrading] = useState<Grading | null>(null);

  const save = useMutation({
    mutationFn: ({ assignment, team, draft }: Grading) =>
      gradeProgramAssignment(
        programId,
        assignment.id,
        team.organizationId,
        gradeInput(draft),
      ),
    onSuccess: () => {
      setGrading(null);
      void queryClient.invalidateQueries({
        queryKey: [...PROGRAM_ASSIGNMENTS_QUERY_KEY, programId],
      });
      showToast({ message: t("saved"), tone: ToastTone.Success });
    },
    onError: (error) =>
      showToast({
        message: errorMessage(error, t("saveFailed")),
        tone: ToastTone.Error,
      }),
  });

  const problem = grading ? gradeDraftProblem(grading.draft) : null;
  const unchanged = grading
    ? gradeDraftUnchanged(grading.draft, grading.team)
    : true;
  const ready =
    grading !== null && problem === null && !unchanged && !save.isPending;
  const setField = (field: keyof GradeDraft, value: string) =>
    setGrading((current) =>
      current
        ? { ...current, draft: { ...current.draft, [field]: value } }
        : current,
    );

  return {
    assignmentTitle: grading?.assignment.title ?? null,
    teamName: grading?.team.organizationName ?? null,
    /** The copy already has a grade, so saving replaces it. */
    regrade: grading ? isGraded(grading.team) : false,
    draft: grading?.draft ?? null,
    start: (assignment: ProgramAssignment, team: ProgramAssignmentTeam) =>
      setGrading({ assignment, team, draft: gradeDraftOf(team) }),
    cancel: () => {
      if (!save.isPending) setGrading(null);
    },
    setScore: (value: string) => setField("score", value),
    setNote: (value: string) =>
      setField("note", value.slice(0, MAX_GRADE_NOTE)),
    noteLength: grading?.draft.note.length ?? 0,
    // An empty form is explained by the hint; only a score out of range is an error to show.
    problem: problem === GradeDraftProblem.ScoreRange ? problem : null,
    canSave: ready,
    save: () => {
      if (grading && ready) save.mutate(grading);
    },
    saving: save.isPending,
  };
}

export type ProgramAssignmentGrade = ReturnType<
  typeof useProgramAssignmentGrade
>;
