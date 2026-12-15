// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { useMoveProgramInstitution } from "@/hooks/use-admin-institutions";
import type { ProgramInstitution } from "@/interfaces/program-institution";

/** The admin's "Kurum" row in a program's settings; coordinators never see it. */
export function MoveProgramInstitution({
  programId,
  current,
  disabled,
}: {
  programId: string;
  current: ProgramInstitution | null;
  disabled: boolean;
}) {
  const t = useTranslations("programSettings");
  const move = useMoveProgramInstitution(programId, current);
  if (move.error) {
    return (
      <p className="text-[13px] text-[#d9464b]">{t("institutionsFailed")}</p>
    );
  }
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="block min-w-[220px] flex-1 text-[12.5px] font-medium text-[#676e78]">
        {t("institution")}
        <select
          value={move.value}
          disabled={disabled || move.isLoading || move.moving}
          onChange={(event) => move.choose(event.target.value)}
          className="mt-1.5 h-11 w-full rounded-2xl border border-[#e9ecef] bg-white px-4 text-[13.5px] text-[#22262b] outline-none focus:border-[#22262b]"
        >
          {move.institutions.map((institution) => (
            <option key={institution.id} value={institution.id}>
              {institution.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        disabled={disabled || !move.canMove}
        onClick={move.move}
        className="h-11 rounded-full bg-[#22262b] px-5 text-[13px] font-medium text-white disabled:bg-[#aeb4bc]"
      >
        {move.moving ? t("movingInstitution") : t("moveInstitution")}
      </button>
      <p className="w-full text-[12px] text-[#858c96]">
        {t("institutionNote")}
      </p>
    </div>
  );
}
