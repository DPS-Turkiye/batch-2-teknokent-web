import type { ProgramWeekMaterial } from "@/interfaces/program-week-material";

export function weekMaterial(
  overrides: Partial<ProgramWeekMaterial> = {},
): ProgramWeekMaterial {
  return {
    id: "material-1",
    week: 1,
    filename: "Hafta 1 - Sunum.pdf",
    contentType: "application/pdf",
    sizeBytes: 2 * 1024 * 1024,
    createdAt: "2026-12-02T09:00:00Z",
    ...overrides,
  };
}
