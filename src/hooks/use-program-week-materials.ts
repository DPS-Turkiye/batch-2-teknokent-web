"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import type { ProgramWeekMaterial } from "@/interfaces/program-week-material";
import { ToastTone } from "@/interfaces/toast";
import { isUploadCanceled, uploadCanceledError } from "@/lib/client/documents";
import {
  deleteProgramWeekMaterial,
  downloadProgramWeekMaterial,
  getProgramWeekMaterials,
  uploadProgramWeekMaterial,
} from "@/lib/client/program-week-materials";
import {
  materialsOfWeek,
  WEEK_MATERIALS_PER_WEEK,
  WeekMaterialProblem,
  weekMaterialProblem,
} from "@/lib/program-week-materials";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

export const programWeekMaterialsQueryKey = (programId: string) =>
  ["coordinator-program", programId, "week-materials"] as const;

/**
 * Haftalık plan › Eğitim materyalleri for the coordinator: each saved week's files, added one at a time with
 * progress and İptal, removed for good after a confirmation, and downloaded.
 */
export function useProgramWeekMaterials(programId: string) {
  const t = useTranslations("programWeekMaterials");
  const { showToast } = useToast();
  const client = useQueryClient();
  const queryKey = programWeekMaterialsQueryKey(programId);
  const query = useQuery({
    queryKey,
    queryFn: () => getProgramWeekMaterials(programId),
  });
  const materials = query.data ?? [];
  // How much of the running upload has gone out (0–1); one upload runs at a time.
  const [uploadSent, setUploadSent] = useState<number | null>(null);
  const uploadAbort = useRef<AbortController | null>(null);
  // The file Kaldır is asking about; the confirmation is open while it is set.
  const [removing, setRemoving] = useState<ProgramWeekMaterial | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: async ({ week, file }: { week: number; file: File }) => {
      const controller = new AbortController();
      uploadAbort.current = controller;
      const added = await uploadProgramWeekMaterial(programId, week, file, {
        onProgress: setUploadSent,
        signal: controller.signal,
      });
      if (controller.signal.aborted) throw uploadCanceledError();
      return added;
    },
    onMutate: () => setUploadSent(0),
    onSettled: () => {
      setUploadSent(null);
      uploadAbort.current = null;
    },
    onSuccess: (added) => {
      // A refetch that landed during the upload may already list it.
      client.setQueryData<ProgramWeekMaterial[]>(queryKey, (current) => [
        ...(current ?? []).filter((item) => item.id !== added.id),
        added,
      ]);
      showToast({ message: t("added"), tone: ToastTone.Success });
    },
    onError: (error) => {
      if (isUploadCanceled(error)) {
        showToast({ message: t("canceled"), tone: ToastTone.Info });
        // A file that was fully sent before İptal may still have been stored.
        void client.invalidateQueries({ queryKey });
        return;
      }
      showToast({
        message: errorMessage(error, t("addFailed")),
        tone: ToastTone.Error,
      });
    },
  });

  const remove = useMutation({
    mutationFn: (material: ProgramWeekMaterial) =>
      deleteProgramWeekMaterial(programId, material),
    onSuccess: (_, material) => {
      client.setQueryData<ProgramWeekMaterial[]>(queryKey, (current) =>
        (current ?? []).filter((item) => item.id !== material.id),
      );
      setRemoving(null);
      showToast({ message: t("removed"), tone: ToastTone.Success });
    },
    onError: (error) => {
      setRemoving(null);
      showToast({
        message: errorMessage(error, t("removeFailed")),
        tone: ToastTone.Error,
      });
      void client.invalidateQueries({ queryKey });
    },
  });

  function add(week: number, file: File) {
    if (upload.isPending) return;
    const problem = weekMaterialProblem(
      file,
      materialsOfWeek(materials, week).length,
    );
    if (problem) {
      showToast({
        message:
          problem === WeekMaterialProblem.WeekFull
            ? t("weekFull", { max: WEEK_MATERIALS_PER_WEEK })
            : problem === WeekMaterialProblem.TooLarge
              ? t("tooLarge")
              : t("notAllowed"),
        tone: ToastTone.Error,
      });
      return;
    }
    upload.mutate({ week, file });
  }

  async function download(material: ProgramWeekMaterial) {
    setDownloadingId(material.id);
    try {
      await downloadProgramWeekMaterial(programId, material);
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
    isLoading: query.isLoading,
    loadError: query.isError,
    materialsOf: (week: number) => materialsOfWeek(materials, week),
    add,
    /** The week whose upload is running, else null. */
    uploadingWeek: upload.isPending ? upload.variables.week : null,
    /** The share of the running upload sent so far, 0–100; null when nothing is uploading. */
    uploadPercent: uploadSent === null ? null : Math.round(uploadSent * 100),
    cancelUpload: () => uploadAbort.current?.abort(),
    removing,
    askRemove: setRemoving,
    cancelRemove: () => setRemoving(null),
    confirmRemove: () => {
      if (removing && !remove.isPending) remove.mutate(removing);
    },
    isRemoving: remove.isPending,
    download: (material: ProgramWeekMaterial) => void download(material),
    downloadingId,
  };
}
