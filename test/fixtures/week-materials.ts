import { vi } from "vitest";

import type { WeekMaterialsState } from "@/components/coordinator/week-materials";

/** A complete useProgramWeekMaterials result: nothing loading, no files, nothing running. */
export function weekMaterialsStub(
  overrides: Partial<WeekMaterialsState> = {},
): WeekMaterialsState {
  return {
    isLoading: false,
    loadError: false,
    materialsOf: () => [],
    add: vi.fn<WeekMaterialsState["add"]>(),
    uploadingWeek: null,
    uploadPercent: null,
    cancelUpload: vi.fn<WeekMaterialsState["cancelUpload"]>(),
    removing: null,
    askRemove: vi.fn<WeekMaterialsState["askRemove"]>(),
    cancelRemove: vi.fn<WeekMaterialsState["cancelRemove"]>(),
    confirmRemove: vi.fn<WeekMaterialsState["confirmRemove"]>(),
    isRemoving: false,
    download: vi.fn<WeekMaterialsState["download"]>(),
    downloadingId: null,
    ...overrides,
  };
}
