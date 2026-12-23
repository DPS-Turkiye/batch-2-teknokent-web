"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import type { AdminProgram } from "@/interfaces/admin-overview";
import type { AdminReport, AdminReportFile } from "@/interfaces/admin-report";
import { ToastTone } from "@/interfaces/toast";
import {
  adminReportPayload,
  adminReportProblem,
  defaultReportStart,
  emptyAdminReportForm,
  toggleReportProgram,
  type AdminReportForm,
} from "@/lib/admin-report";
import {
  createAdminReport,
  deleteAdminReport,
  downloadAdminReport,
  getAdminReports,
} from "@/lib/client/admin-reports";
import { isoDay } from "@/lib/coordinator-calendar";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

export const ADMIN_REPORTS_QUERY_KEY = ["admin-reports"] as const;

/** Reports shown before "show all". */
const RECENT_REPORTS = 3;

/** The saved official reports: opening either file, and deleting one after a confirm. */
export function useAdminReports() {
  const t = useTranslations("adminReports");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [showAll, setShowAll] = useState(false);
  const [deleting, setDeleting] = useState<AdminReport | null>(null);
  const query = useQuery({
    queryKey: ADMIN_REPORTS_QUERY_KEY,
    queryFn: getAdminReports,
  });
  const reports = query.data ?? [];

  const download = useMutation({
    mutationFn: ({
      report,
      file,
    }: {
      report: AdminReport;
      file: AdminReportFile;
    }) => downloadAdminReport(report, file),
    onError: (error) =>
      showToast({
        message: errorMessage(error, t("downloadFailed")),
        tone: ToastTone.Error,
      }),
  });

  const remove = useMutation({
    mutationFn: (report: AdminReport) => deleteAdminReport(report.id),
    onSuccess: () => {
      setDeleting(null);
      showToast({ message: t("deleted"), tone: ToastTone.Success });
    },
    onError: (error) =>
      showToast({
        message: errorMessage(error, t("deleteFailed")),
        tone: ToastTone.Error,
      }),
    // After a failure too: another admin may have deleted it first.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_REPORTS_QUERY_KEY });
    },
  });

  return {
    reports: showAll ? reports : reports.slice(0, RECENT_REPORTS),
    total: reports.length,
    canShowAll: !showAll && reports.length > RECENT_REPORTS,
    showAll: () => setShowAll(true),
    isLoaded: query.isSuccess,
    isLoading: query.isLoading,
    error: query.error,
    download: (report: AdminReport, file: AdminReportFile) =>
      download.mutate({ report, file }),
    isDownloading: download.isPending,
    deleting,
    askDelete: setDeleting,
    // Not while it is being deleted: the answer would then close a confirm opened since.
    cancelDelete: () => {
      if (!remove.isPending) setDeleting(null);
    },
    confirmDelete: () => {
      if (deleting) remove.mutate(deleting);
    },
    isDeleting: remove.isPending,
  };
}

export type AdminReportsState = ReturnType<typeof useAdminReports>;

/** The "make a report" form. The start day follows the chosen programs until the admin sets one. */
export function useAdminReportForm(
  programs: readonly AdminProgram[],
  onClose: () => void,
) {
  const t = useTranslations("adminReports");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [today] = useState(() => isoDay(new Date()));
  const [form, setForm] = useState(() => emptyAdminReportForm(today));
  const from =
    form.from ?? defaultReportStart(programs, form.programIds, today);
  const problem = adminReportProblem(form, from);

  const create = useMutation({
    mutationFn: createAdminReport,
    onSuccess: () => {
      showToast({ message: t("created"), tone: ToastTone.Success });
      onClose();
    },
    // After a failure too: a request that timed out may still have made its report.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_REPORTS_QUERY_KEY });
    },
  });

  return {
    form,
    from,
    update: <Field extends keyof AdminReportForm>(
      field: Field,
      value: AdminReportForm[Field],
    ) => setForm((current) => ({ ...current, [field]: value })),
    toggleProgram: (programId: string) =>
      setForm((current) => ({
        ...current,
        programIds: toggleReportProgram(current.programIds, programId),
      })),
    problem,
    save: () => {
      if (!problem && !create.isPending) {
        create.mutate(adminReportPayload(form, from));
      }
    },
    /** Not while the report is being made: its answer, good or bad, belongs to this form. */
    close: () => {
      if (!create.isPending) onClose();
    },
    isSaving: create.isPending,
    saveError: create.error
      ? errorMessage(create.error, t("createFailed"))
      : null,
  };
}
