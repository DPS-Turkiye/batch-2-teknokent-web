import type { ProgramWeekMaterial } from "@/interfaces/program-week-material";
import { DOCUMENT_MAX_BYTES } from "@/lib/const";

/** Mirrors the backend's limit per week (ProgramWeekMaterialService.MAX_PER_WEEK). */
export const WEEK_MATERIALS_PER_WEEK = 20;

/** The types a week takes, as the backend's upload checks accept them: PDF, Word, Excel and PowerPoint. */
const MATERIAL_EXTENSIONS = [".pdf", ".docx", ".xlsx", ".pptx"];

export enum WeekMaterialProblem {
  NotAllowed = "NOT_ALLOWED",
  TooLarge = "TOO_LARGE",
  WeekFull = "WEEK_FULL",
}

/**
 * Why `file` can't be added to a week that already holds `inWeek` files, or null. The backend checks the same and
 * more (the file's content); this only spares an upload that would be refused.
 */
export function weekMaterialProblem(file: File, inWeek: number) {
  if (inWeek >= WEEK_MATERIALS_PER_WEEK) return WeekMaterialProblem.WeekFull;
  const name = file.name.toLowerCase();
  if (!MATERIAL_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return WeekMaterialProblem.NotAllowed;
  }
  if (file.size > DOCUMENT_MAX_BYTES) return WeekMaterialProblem.TooLarge;
  return null;
}

/** The files of `week`, in the order the backend sent them (oldest first). */
export function materialsOfWeek(
  materials: readonly ProgramWeekMaterial[],
  week: number,
) {
  return materials.filter((material) => material.week === week);
}
