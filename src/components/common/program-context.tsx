"use client";

import { useTranslations } from "next-intl";

/**
 * The program captured on the relationship, rather than the startup's current membership. `showLabel` prints
 * "Program:" for screens where the chip stands on its own rather than in a list of programs.
 */
export function ProgramContext({
  name,
  showLabel = false,
}: {
  name?: string | null | undefined;
  showLabel?: boolean;
}) {
  const t = useTranslations("programContext");
  return (
    <span className="inline-flex rounded-full bg-[#f4f5f7] px-2.5 py-1 text-xs text-[#676e78]">
      <span
        className={showLabel ? "mr-1 font-medium text-[#4a5059]" : "sr-only"}
      >
        {t("label")}:{" "}
      </span>
      {name || t("unknown")}
    </span>
  );
}
