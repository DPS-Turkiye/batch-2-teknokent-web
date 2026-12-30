"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { Download, FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { useMyWeekMaterials } from "@/hooks/use-my-week-materials";
import { formatFileSize } from "@/lib/utils";

/** A week's Eğitim materyalleri on Süreç, each to download; nothing while the week has none. */
export function WeekMaterialFiles({
  week,
  programId = null,
}: {
  week: number;
  programId?: string | null;
}) {
  const t = useTranslations("programWeekFiles");
  const materials = useMyWeekMaterials(programId);
  const headingId = useId();
  const files = materials.materialsOf(week);
  if (files.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <h3 id={headingId} className="text-[12px] font-semibold text-[#4a5059]">
        {t("title")}
      </h3>
      <ul aria-labelledby={headingId} className="space-y-1.5">
        {files.map((file) => (
          <li key={file.id}>
            <button
              type="button"
              onClick={() => materials.download(file)}
              disabled={materials.downloadingId === file.id}
              aria-label={t("downloadLabel", { name: file.filename })}
              className="flex w-full items-center gap-2 rounded-lg border border-[#e4e7ea] bg-white px-3 py-2 text-left hover:bg-[#f7f8fa] disabled:opacity-60"
            >
              <FileText aria-hidden className="size-4 text-[#858c96]" />
              <span className="min-w-0 flex-1 truncate text-[13px] text-[#22262b]">
                {file.filename}
              </span>
              <span className="text-[11.5px] text-[#858c96]">
                {formatFileSize(file.sizeBytes)}
              </span>
              <Download aria-hidden className="size-4 text-[#676e78]" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
