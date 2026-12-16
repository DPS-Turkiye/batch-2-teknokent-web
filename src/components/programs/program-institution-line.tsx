// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";

import type { ProgramInstitution } from "@/interfaces/program-institution";
import { programBrand } from "@/lib/program-institution";

/** "Menton · X" under a program's title, with X's logo; nothing for an ODTÜ Teknokent program. */
export function ProgramInstitutionLine({
  institution,
}: {
  institution: ProgramInstitution | null;
}) {
  const t = useTranslations("programInstitution");
  const brand = programBrand(institution);
  if (!brand) return null;
  return (
    <p className="mt-1 flex items-center gap-2 text-[13px] font-medium text-[#4a5059]">
      {brand.logoUrl ? (
        <Image
          src={brand.logoUrl}
          // The name beside it says the same, so the logo is decoration for a screen reader.
          alt=""
          width={20}
          height={20}
          // The backend serves it on its own address, outside Next's image optimizer.
          unoptimized
          className="size-5 rounded object-contain"
        />
      ) : null}
      <span>{t("brand", { name: brand.name })}</span>
    </p>
  );
}
