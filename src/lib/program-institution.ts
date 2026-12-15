import {
  InstitutionKind,
  type AdminInstitution,
  type InstitutionInput,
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
