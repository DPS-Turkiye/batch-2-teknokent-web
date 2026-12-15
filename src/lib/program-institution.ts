import {
  InstitutionKind,
  type AdminInstitution,
  type InstitutionInput,
  type ProgramInstitution,
} from "@/interfaces/program-institution";
import { getPublicBackendUrl } from "@/lib/const";

/** The backend's limit on an institution's name. */
export const INSTITUTION_NAME_MAX = 120;

/** The kinds in the order the admin picks from. */
export const INSTITUTION_KINDS: readonly InstitutionKind[] =
  Object.values(InstitutionKind);

/** The logo's full address on the backend, which serves it without a sign-in; null when there is none. */
export function institutionLogoUrl(logoPath: string | null) {
  return logoPath ? `${getPublicBackendUrl()}${logoPath}` : null;
}

/** The form's values as the backend takes them, or null while the name is empty or too long. */
export function institutionInput(
  name: string,
  kind: InstitutionKind,
): InstitutionInput | null {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > INSTITUTION_NAME_MAX) return null;
  return { name: trimmed, kind };
}

/** The institution a draft names, or the default one when it names none; null until the list is read. */
export function chosenInstitution<T extends ProgramInstitution>(
  institutions: readonly T[],
  institutionId: string | null,
): T | null {
  return (
    institutions.find((institution) =>
      institutionId === null
        ? institution.isDefault
        : institution.id === institutionId,
    ) ?? null
  );
}

/** "Tüm kurumlar": the filter value that keeps every program. */
export const ALL_INSTITUTIONS = "";

/** Whether the program is the chosen institution's; every program is, for ALL_INSTITUTIONS. */
export function inInstitution(
  program: { institutionId: string },
  institutionId: string,
) {
  return (
    institutionId === ALL_INSTITUTIONS ||
    program.institutionId === institutionId
  );
}

/** The programs of one institution, or all of them for ALL_INSTITUTIONS. */
export function programsOfInstitution<T extends { institutionId: string }>(
  programs: readonly T[],
  institutionId: string,
): T[] {
  return programs.filter((program) => inInstitution(program, institutionId));
}

/** The institution's name for an export cell; empty while the list is not read. */
export function institutionNameOf(
  institutions: readonly ProgramInstitution[],
  institutionId: string | null | undefined,
) {
  return (
    institutions.find((institution) => institution.id === institutionId)
      ?.name ?? ""
  );
}

/**
 * What a program page shows of its institution: nothing for ODTÜ Teknokent (its pages stay as they were), else the
 * institution's name and its logo's address.
 */
export function programBrand(institution: ProgramInstitution | null) {
  if (!institution || institution.isDefault) return null;
  return {
    name: institution.name,
    logoUrl: institutionLogoUrl(institution.logoPath),
  };
}

/** Why Sil is not offered: ODTÜ Teknokent always stays, and an institution with programs keeps them. */
export enum InstitutionDeleteBlock {
  Default = "default",
  HasPrograms = "hasPrograms",
}

export function institutionDeleteBlock(
  institution: AdminInstitution,
): InstitutionDeleteBlock | null {
  if (institution.isDefault) return InstitutionDeleteBlock.Default;
  if (institution.programCount > 0) return InstitutionDeleteBlock.HasPrograms;
  return null;
}
