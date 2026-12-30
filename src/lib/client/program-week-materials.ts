import type { ProgramWeekMaterial } from "@/interfaces/program-week-material";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { postUpload, type UploadOptions } from "@/lib/client/documents";
import { downloadBackendFile } from "@/lib/client/download";

const weeksUrl = (programId: string) =>
  `/api/coordinator/programs/${encodeURIComponent(programId)}/weeks`;

/** Every week's files of a program, for its coordinators and admins. */
export async function getProgramWeekMaterials(programId: string) {
  return requireSuccess(
    await backendHttp.get<ProgramWeekMaterial[]>(
      `${weeksUrl(programId)}/materials`,
    ),
  );
}

/** Adds one file to a saved week, reporting progress and stoppable through `signal` (İptal). */
export async function uploadProgramWeekMaterial(
  programId: string,
  week: number,
  file: File,
  options: UploadOptions,
) {
  const data = new FormData();
  data.set("file", file);
  return postUpload<ProgramWeekMaterial>(
    `${weeksUrl(programId)}/${week}/materials`,
    data,
    undefined,
    options,
  );
}

/** Kaldır: deletes the file for good. */
export async function deleteProgramWeekMaterial(
  programId: string,
  material: Pick<ProgramWeekMaterial, "id" | "week">,
) {
  requireSuccess(
    await backendHttp.delete<void>(
      `${weeksUrl(programId)}/${material.week}/materials/${encodeURIComponent(material.id)}`,
    ),
  );
}

export async function downloadProgramWeekMaterial(
  programId: string,
  material: Pick<ProgramWeekMaterial, "id" | "filename">,
) {
  await downloadBackendFile(
    `${weeksUrl(programId)}/materials/${encodeURIComponent(material.id)}/content`,
    {},
    material.filename,
  );
}

const MINE_URL = "/api/programs/mine/weeks/materials";

/**
 * The files of the weeks of one of the caller's programs that the caller may see (a participant's Süreç); the program
 * the startup works in when none is named.
 */
export async function getMyWeekMaterials(programId: string | null = null) {
  return requireSuccess(
    await backendHttp.get<ProgramWeekMaterial[]>(MINE_URL, {
      params: { programId: programId ?? undefined },
    }),
  );
}

export async function downloadMyWeekMaterial(
  material: Pick<ProgramWeekMaterial, "id" | "filename">,
  programId: string | null = null,
) {
  await downloadBackendFile(
    `${MINE_URL}/${encodeURIComponent(material.id)}/content`,
    programId ? { programId } : {},
    material.filename,
  );
}
