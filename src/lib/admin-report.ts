import type { AdminProgram } from "@/interfaces/admin-overview";
import type {
  AdminReport,
  AdminReportFile,
  CreateAdminReportPayload,
} from "@/interfaces/admin-report";
import { isoDay } from "@/lib/coordinator-calendar";

/** The backend's limits. */
export const ADMIN_REPORT_NOTE_MAX = 2000;
export const ADMIN_REPORT_PROGRAMS_MAX = 20;
const ADMIN_REPORT_FIRST_DAY = "2000-01-01";

export type AdminReportForm = {
  programIds: string[];
  /** What the admin typed; null while it follows the chosen programs' start. */
  from: string | null;
  to: string;
  note: string;
  includeScores: boolean;
  includeComments: boolean;
};

export type AdminReportProblem = "programs" | "tooMany" | "dates" | "order";

type ReportProgram = Pick<
  AdminProgram,
  "id" | "name" | "createdAt" | "startDate"
>;

/** No program is chosen to start with: the admin says which ones the report covers. */
export function emptyAdminReportForm(today: string): AdminReportForm {
  return {
    programIds: [],
    from: null,
    to: today,
    note: "",
    includeScores: true,
    includeComments: true,
  };
}

/**
 * The earliest start of the chosen programs, or the day one was added when it has no start date. Never after today, so
 * a program that has not started yet still gives days in order.
 */
export function defaultReportStart(
  programs: readonly ReportProgram[],
  programIds: readonly string[],
  today: string,
) {
  return programs
    .filter((program) => programIds.includes(program.id))
    .map((program) => program.startDate ?? isoDay(new Date(program.createdAt)))
    .reduce(
      (first, day) => (day < first ? day : first),
      programIds.length === 0 ? "" : today,
    );
}

export function toggleReportProgram(
  programIds: readonly string[],
  programId: string,
) {
  return programIds.includes(programId)
    ? programIds.filter((id) => id !== programId)
    : [...programIds, programId];
}

/** Why the report cannot be made yet, or null. `from` is the day the form shows. */
export function adminReportProblem(
  form: AdminReportForm,
  from: string,
): AdminReportProblem | null {
  if (form.programIds.length === 0) return "programs";
  if (form.programIds.length > ADMIN_REPORT_PROGRAMS_MAX) return "tooMany";
  // A half-typed year ("0202") counts as no day yet.
  if (from < ADMIN_REPORT_FIRST_DAY || !form.to) return "dates";
  return from > form.to ? "order" : null;
}

export function adminReportPayload(
  form: AdminReportForm,
  from: string,
): CreateAdminReportPayload {
  return {
    programIds: form.programIds,
    from,
    to: form.to,
    note: form.note.trim() || null,
    includeScores: form.includeScores,
    includeComments: form.includeComments,
  };
}

/** The name the backend gives the file, for when its header cannot be read. */
export function adminReportFilename(
  report: Pick<AdminReport, "from" | "to">,
  file: AdminReportFile,
) {
  return `menton-rapor-${report.from}-${report.to}.${file}`;
}
