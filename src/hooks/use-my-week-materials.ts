"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { ProgramWeekMaterial } from "@/interfaces/program-week-material";
import { ToastTone } from "@/interfaces/toast";
import {
  downloadMyWeekMaterial,
  getMyWeekMaterials,
} from "@/lib/client/program-week-materials";
import { materialsOfWeek } from "@/lib/program-week-materials";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

export const MY_WEEK_MATERIALS_QUERY_KEY = [
  "program",
  "week-materials",
] as const;

/**
 * Eğitim materyalleri on Süreç: the files of the weeks the participant may see, read once for every week card.
 * Someone outside a program (404/403), or a failed read, simply gets no files: the week cards already report their own
 * state, and a week without files looks the same.
 */
export function useMyWeekMaterials(programId: string | null = null) {
  const t = useTranslations("programWeekFiles");
  const { showToast } = useToast();
  const query = useQuery({
    queryKey: [...MY_WEEK_MATERIALS_QUERY_KEY, programId],
    queryFn: () => getMyWeekMaterials(programId),
    retry: false,
  });
  const materials = query.data ?? [];
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  async function download(material: ProgramWeekMaterial) {
    setDownloadingId(material.id);
    try {
      await downloadMyWeekMaterial(material, programId);
    } catch (error) {
      showToast({
        message: errorMessage(error, t("downloadFailed")),
        tone: ToastTone.Error,
      });
    } finally {
      setDownloadingId(null);
    }
  }

  return {
    materialsOf: (week: number) => materialsOfWeek(materials, week),
    download: (material: ProgramWeekMaterial) => void download(material),
    downloadingId,
  };
}
