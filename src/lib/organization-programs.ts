import { ProgramStatus, type OrganizationPrograms } from "@/interfaces/program";

/**
 * The program a startup works in: the one it chose, else the last one it
 * joined. Same rule the backend uses to pick the mentee's mentor pool.
 */
export function currentOrganizationProgram(
  data: OrganizationPrograms | null | undefined,
) {
  if (!data) return null;
  return (
    data.programs.find((program) => program.id === data.activeProgramId) ??
    data.programs.at(-1) ??
    null
  );
}

/** A program whose week and attendance Süreç shows. Without an id the backend answers for the startup's own one. */
export type ProcessProgram = { id: string | null; name: string | null };

/**
 * The programs on Süreç: the one the startup works in first, even when it is over, then the others it is in that are
 * running. Without such others no program name is needed, so there is a single entry without one.
 */
export function processPrograms(
  data: OrganizationPrograms | null | undefined,
): ProcessProgram[] {
  const current = currentOrganizationProgram(data);
  const others = (data?.programs ?? []).filter(
    (program) =>
      program.id !== current?.id && program.status === ProgramStatus.Active,
  );
  if (!current || others.length === 0) return [{ id: null, name: null }];
  return [current, ...others].map(({ id, name }) => ({ id, name }));
}
