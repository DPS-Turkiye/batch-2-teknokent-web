import {
  InstitutionKind,
  type AdminInstitution,
} from "@/interfaces/program-institution";

export const ODTU_TEKNOKENT_ID = "a1650000-0000-4000-8000-000000000001";

export function adminInstitution(
  overrides: Partial<AdminInstitution> = {},
): AdminInstitution {
  return {
    id: "inst-1",
    name: "Bilkent Cyberpark",
    kind: InstitutionKind.Technopark,
    logoPath: null,
    isDefault: false,
    programCount: 0,
    ...overrides,
  };
}

export const odtuTeknokent = adminInstitution({
  id: ODTU_TEKNOKENT_ID,
  name: "ODTÜ Teknokent",
  isDefault: true,
  programCount: 12,
});
