"use client";

import { useOrganizationPrograms } from "@/hooks/use-programs";
import { processPrograms } from "@/lib/organization-programs";

/** The programs whose week and attendance Süreç shows; just the startup's own one when the list cannot be loaded. */
export function useProcessPrograms({ enabled = true } = {}) {
  const { data, isLoading } = useOrganizationPrograms({ enabled });
  return { programs: processPrograms(data), isLoading };
}
