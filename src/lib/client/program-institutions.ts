import type {
  AdminInstitution,
  InstitutionInput,
  ProgramInstitution,
} from "@/interfaces/program-institution";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { postUpload } from "@/lib/client/documents";

const BASE = "/api/admin/institutions";

const institutionUrl = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

/** Every institution with how many programs it runs, ODTÜ Teknokent included. */
export async function getInstitutions() {
  return requireSuccess(await backendHttp.get<AdminInstitution[]>(BASE));
}

export async function createInstitution(input: InstitutionInput) {
  return requireSuccess(await backendHttp.post<AdminInstitution>(BASE, input));
}

export async function updateInstitution(id: string, input: InstitutionInput) {
  return requireSuccess(
    await backendHttp.put<AdminInstitution>(institutionUrl(id), input),
  );
}

/** Refused for ODTÜ Teknokent and for an institution that still runs a program. */
export async function deleteInstitution(id: string) {
  requireSuccess(await backendHttp.delete<void>(institutionUrl(id)));
}

/** Replaces the logo; the old file is deleted once the new one is saved. */
export async function uploadInstitutionLogo(id: string, file: File) {
  const data = new FormData();
  data.set("file", file);
  return postUpload<AdminInstitution>(`${institutionUrl(id)}/logo`, data);
}

export async function removeInstitutionLogo(id: string) {
  return requireSuccess(
    await backendHttp.delete<AdminInstitution>(`${institutionUrl(id)}/logo`),
  );
}

/** Puts the program under another institution; its pages and mails carry that name from then on. */
export async function moveProgramToInstitution(
  programId: string,
  institutionId: string,
) {
  return requireSuccess(
    await backendHttp.put<ProgramInstitution>(
      `/api/admin/programs/${encodeURIComponent(programId)}/institution`,
      { institutionId },
    ),
  );
}
