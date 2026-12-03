"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { Download, FileText, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { DangerButton } from "@/components/common/danger-button";
import { ModalDialog } from "@/components/common/modal-dialog";
import { SecondaryButton } from "@/components/common/secondary-button";
import type { useProgramWeekMaterials } from "@/hooks/use-program-week-materials";
import { DOCUMENT_UPLOAD_ACCEPT } from "@/lib/const";
import { formatFileSize, formatLongDate } from "@/lib/utils";

export type WeekMaterialsState = ReturnType<typeof useProgramWeekMaterials>;

const ADD_BUTTON =
  "inline-flex shrink-0 items-center rounded-full border border-[#e9ecef] bg-white px-[14px] py-1.5 text-[12.5px] font-medium text-[#22262b] focus-within:outline-2 focus-within:outline-offset-2";

/**
 * Eğitim materyalleri of one saved week: its files to download, "Dosya ekle" (one upload at a time, with progress and
 * İptal) and Kaldır. While `canEdit` is false (the week is not saved, or the plan has unsaved edits) adding is off and
 * a hint says why; a `locked` plan (archived, or a file being read) keeps only the downloads.
 */
export function WeekMaterials({
  week,
  materials,
  canEdit,
  locked,
}: {
  week: number;
  materials: WeekMaterialsState;
  canEdit: boolean;
  locked: boolean;
}) {
  const t = useTranslations("programWeekMaterials");
  const hintId = useId();
  const locale = useLocale();
  const files = materials.materialsOf(week);
  const headingId = `week-${week}-materials`;
  const uploadingHere = materials.uploadingWeek === week;
  const addDisabled = !canEdit || materials.uploadingWeek !== null;

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-2 rounded-xl border border-[#eef0f2] bg-[#fafbfc] p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h4
          id={headingId}
          className="mr-auto text-[12.5px] font-semibold text-[#22262b]"
        >
          {t("title")}
        </h4>
        {locked ? null : (
          <label
            className={`${ADD_BUTTON} ${addDisabled ? "cursor-default text-[#aeb4bc]" : "cursor-pointer"}`}
          >
            {uploadingHere && materials.uploadPercent !== null
              ? t("adding", { percent: materials.uploadPercent })
              : t("add")}
            <input
              type="file"
              className="sr-only"
              accept={DOCUMENT_UPLOAD_ACCEPT}
              disabled={addDisabled}
              aria-label={t("addTo", { week })}
              aria-describedby={canEdit ? undefined : hintId}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) materials.add(week, file);
              }}
            />
          </label>
        )}
      </div>
      {!canEdit && !locked ? (
        <p id={hintId} className="text-[12px] text-[#858c96]">
          {t("saveFirst")}
        </p>
      ) : null}
      {uploadingHere && materials.uploadPercent !== null ? (
        <div className="flex items-center gap-3">
          <progress
            max={100}
            value={materials.uploadPercent}
            aria-label={t("progressOf", { week })}
            className="h-1.5 flex-1 overflow-hidden rounded-full accent-[#e86f22]"
          />
          <button
            type="button"
            onClick={materials.cancelUpload}
            className="text-[12px] font-medium text-[#676e78] hover:text-[#22262b]"
          >
            {t("cancel")}
          </button>
        </div>
      ) : null}
      {materials.isLoading ? (
        <p role="status" className="text-[12px] text-[#858c96]">
          {t("loading")}
        </p>
      ) : materials.loadError ? (
        <p role="alert" className="text-[12px] text-[#b42318]">
          {t("loadFailed")}
        </p>
      ) : files.length === 0 ? (
        <p className="text-[12px] text-[#858c96]">{t("empty")}</p>
      ) : (
        <ul aria-labelledby={headingId} className="space-y-1.5">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-3 py-2"
            >
              <FileText aria-hidden className="size-4 text-[#858c96]" />
              <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#22262b]">
                {file.filename}
              </span>
              <span className="text-[11.5px] text-[#858c96]">
                {formatFileSize(file.sizeBytes)} ·{" "}
                {formatLongDate(file.createdAt, locale)}
              </span>
              <button
                type="button"
                onClick={() => materials.download(file)}
                disabled={materials.downloadingId === file.id}
                aria-label={t("downloadLabel", { name: file.filename })}
                className="grid size-7 place-items-center rounded-full text-[#676e78] hover:bg-[#f3f4f6] disabled:opacity-50"
              >
                <Download aria-hidden className="size-4" />
              </button>
              {locked ? null : (
                <button
                  type="button"
                  onClick={() => materials.askRemove(file)}
                  aria-label={t("removeLabel", { name: file.filename })}
                  className="grid size-7 place-items-center rounded-full text-[#c24135] hover:bg-[#fdf1ef]"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Kaldır's question: the file is deleted for good, and participants lose it at once. */
export function WeekMaterialRemoveDialog({
  materials,
}: {
  materials: WeekMaterialsState;
}) {
  const t = useTranslations("programWeekMaterials");
  if (!materials.removing) return null;
  return (
    <ModalDialog
      labelledBy="remove-week-material-title"
      onClose={materials.cancelRemove}
    >
      <h2
        id="remove-week-material-title"
        className="text-base font-semibold text-[#22262b]"
      >
        {t("removeTitle")}
      </h2>
      <p className="text-sm text-[#515861]">
        {t("removeBody", {
          name: materials.removing.filename,
          week: materials.removing.week,
        })}
      </p>
      <div className="flex justify-end gap-2">
        <SecondaryButton
          onClick={materials.cancelRemove}
          disabled={materials.isRemoving}
        >
          {t("removeKeep")}
        </SecondaryButton>
        <DangerButton
          onClick={materials.confirmRemove}
          disabled={materials.isRemoving}
        >
          {materials.isRemoving ? t("removing") : t("removeConfirm")}
        </DangerButton>
      </div>
    </ModalDialog>
  );
}
