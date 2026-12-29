import type {
  ProgramPlanWeek,
  ProgramPlanWeekInput,
  ProgramSpecialDay,
  ProgramThisWeek,
  ProgramWeekPlan,
  ProgramWeeksSoFar,
  WeekVisibility,
} from "@/interfaces/program-week";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

const planUrl = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/weeks`;

export async function getProgramWeekPlan(programId: string) {
  return requireSuccess(
    await backendHttp.get<ProgramWeekPlan>(planUrl(programId)),
  );
}

export async function saveProgramWeekPlan(
  programId: string,
  weeks: ProgramPlanWeekInput[],
  specialDays: ProgramSpecialDay[],
) {
  return requireSuccess(
    await backendHttp.put<ProgramWeekPlan>(planUrl(programId), {
      weeks,
      specialDays,
    }),
  );
}

export async function setProgramWeekVisibility(
  programId: string,
  week: number,
  visibility: WeekVisibility,
) {
  return requireSuccess(
    await backendHttp.put<ProgramPlanWeek>(
      `${planUrl(programId)}/${week}/visibility`,
      { visibility },
    ),
  );
}

/** Without a program the backend answers for the one the startup works in. */
export async function getProgramThisWeek(programId: string | null = null) {
  return requireSuccess(
    await backendHttp.get<ProgramThisWeek>("/api/programs/mine/this-week", {
      params: { programId: programId ?? undefined },
    }),
  );
}

export async function getProgramWeeksSoFar(programId: string | null = null) {
  return requireSuccess(
    await backendHttp.get<ProgramWeeksSoFar>("/api/programs/mine/weeks", {
      params: { programId: programId ?? undefined },
    }),
  );
}

export async function alignProgramDates(programId: string) {
  return requireSuccess(
    await backendHttp.post<ProgramWeekPlan>(
      `${planUrl(programId)}/align-dates`,
    ),
  );
}
