import type {
  GradeProgramAssignmentInput,
  ProgramAssignmentTeam,
} from "@/interfaces/program-assignment";

/** The backend's bounds on a grade: a whole score from 0 to 100 and a note of at most 2000 characters. */
export const MAX_GRADE_SCORE = 100;
export const MAX_GRADE_NOTE = 2000;

/** The grade form; empty strings stand for fields left out. */
export type GradeDraft = {
  score: string;
  note: string;
};

/** Why the grade cannot be saved yet, as a `programAssignments.grade.problems` key. */
export enum GradeDraftProblem {
  Empty = "empty",
  ScoreRange = "scoreRange",
}

/** The score as a whole number, null when left empty, undefined when it is not a whole number from 0 to 100. */
function scoreOf(score: string): number | null | undefined {
  const trimmed = score.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return undefined;
  const value = Number(trimmed);
  return value <= MAX_GRADE_SCORE ? value : undefined;
}

export function gradeDraftOf(team: ProgramAssignmentTeam): GradeDraft {
  return {
    score: team.gradeScore === null ? "" : String(team.gradeScore),
    note: team.gradeNote ?? "",
  };
}

/** The first problem with the draft, or null: the score must be in range, and a score or a note must be given. */
export function gradeDraftProblem(draft: GradeDraft): GradeDraftProblem | null {
  const score = scoreOf(draft.score);
  if (score === undefined) return GradeDraftProblem.ScoreRange;
  if (score === null && !draft.note.trim()) return GradeDraftProblem.Empty;
  return null;
}

export function gradeInput(draft: GradeDraft): GradeProgramAssignmentInput {
  return {
    score: scoreOf(draft.score) ?? null,
    note: draft.note.trim() || null,
  };
}

/** True when saving would change nothing, so the save button can stay off. */
export function gradeDraftUnchanged(
  draft: GradeDraft,
  team: ProgramAssignmentTeam,
): boolean {
  const input = gradeInput(draft);
  return input.score === team.gradeScore && input.note === team.gradeNote;
}

/** Whether a coordinator has graded the team's copy yet. */
export function isGraded(team: ProgramAssignmentTeam): boolean {
  return team.gradedAt !== null;
}
