"use client";

import { Download, FileText } from "lucide-react";
import { useTranslations } from "next-intl";

import { useOpenDocument } from "@/hooks/use-startup-documents";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
/** A file sent in a chat; opens the preview, which also downloads it. */
export function SharedFileCard({
  documentId,
  name,
}: {
  documentId: string;
  name: string;
}) {
  const t = useTranslations("sharedUi");
  const openDocument = useOpenDocument();
  return (
    <button
      type="button"
      onClick={() => void openDocument(documentId)}
      aria-label={t("openSharedFile", { name })}
      className="flex max-w-full items-center gap-2.5 rounded-[10px] border border-[#e4e7ea] bg-white px-3.5 py-2.5 text-left text-[#1a1a1a] hover:bg-[#fafafa]"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-[#d9eddb] text-[#3d8750]">
        <FileText className="size-[18px]" />
      </span>
      <strong className="min-w-0 max-w-[300px] truncate text-[13px] font-medium">
        {name}
      </strong>
      <Download className="size-4 shrink-0 text-[#666b75]" />
    </button>
  );
}
