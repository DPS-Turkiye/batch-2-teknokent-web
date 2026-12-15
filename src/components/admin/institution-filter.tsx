// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { AdminIcon } from "@/components/admin/admin-ui";
import type { useInstitutionFilter } from "@/hooks/use-admin-institutions";
import { ALL_INSTITUTIONS } from "@/lib/program-institution";

/** "Kurum: Tüm kurumlar / X"; nothing while there is only one institution. */
export function InstitutionFilter({
  filter,
  onChoose = filter.choose,
}: {
  filter: ReturnType<typeof useInstitutionFilter>;
  /** Defaults to the filter's own; a screen passes its own to reset what depends on the program. */
  onChoose?: (value: string) => void;
}) {
  const t = useTranslations("institutionFilter");
  if (!filter.shown) return null;
  return (
    <label className="flex h-[42px] items-center gap-2 rounded-full border border-[#e9ecef] bg-white px-4 text-[13px]">
      <span className="text-[#858c96]">{t("label")}</span>
      <select
        aria-label={t("label")}
        value={filter.institutionId}
        onChange={(event) => onChoose(event.target.value)}
        className="max-w-[180px] appearance-none bg-transparent font-medium text-[#22262b] outline-none"
      >
        <option value={ALL_INSTITUTIONS}>{t("all")}</option>
        {filter.institutions.map((institution) => (
          <option key={institution.id} value={institution.id}>
            {institution.name}
          </option>
        ))}
      </select>
      <AdminIcon src="/admin/chevron-down-sm.svg" width={16} height={16} />
    </label>
  );
}
