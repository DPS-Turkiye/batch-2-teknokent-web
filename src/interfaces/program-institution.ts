/** What kind of body runs a program; mirrors the backend's InstitutionKind. */
export enum InstitutionKind {
  University = "UNIVERSITY",
  Technopark = "TECHNOPARK",
  Incubator = "INCUBATOR",
  Company = "COMPANY",
  PublicBody = "PUBLIC_BODY",
  Ngo = "NGO",
  Other = "OTHER",
}

/** The institution a program belongs to. `isDefault` is ODTÜ Teknokent, which every older program sits under. */
export interface ProgramInstitution {
  id: string;
  name: string;
  kind: InstitutionKind;
  /** The logo's public path on the backend, versioned so a new logo is fetched again; null when there is none. */
  logoPath: string | null;
  isDefault: boolean;
}

/** An institution as the admin's Kurumlar page lists it. */
export interface AdminInstitution extends ProgramInstitution {
  programCount: number;
}

export interface InstitutionInput {
  name: string;
  kind: InstitutionKind;
}
