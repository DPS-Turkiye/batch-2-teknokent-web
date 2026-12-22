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
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ADMIN_REPORTS_QUERY_KEY }),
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
    cancelDelete: () => setDeleting(null),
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
  onDone: () => void,
) {
  const t = useTranslations("adminReports");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() =>
    emptyAdminReportForm(isoDay(new Date())),
  );
  const from = form.from ?? defaultReportStart(programs, form.programIds);
  const problem = adminReportProblem(form, from);

  const create = useMutation({
    mutationFn: createAdminReport,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_REPORTS_QUERY_KEY });
      showToast({ message: t("created"), tone: ToastTone.Success });
      onDone();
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
    isSaving: create.isPending,
    saveError: create.error
      ? errorMessage(create.error, t("createFailed"))
      : null,
  };
}
