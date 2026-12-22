// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";

import { AdminReportDialog } from "@/components/admin/admin-report-dialog";
import {
  AdminOverlay,
  OutlineButton,
  QueryNotice,
  SolidButton,
} from "@/components/admin/admin-ui";
import {
  useAdminReports,
  type AdminReportsState,
} from "@/hooks/use-admin-reports";
import type { AdminProgram } from "@/interfaces/admin-overview";
import { AdminReportFile, type AdminReport } from "@/interfaces/admin-report";
import { formatCalendarDay, formatDateTime } from "@/lib/utils";

/** Raporlama → Resmî raporlar: make an official report, and open or delete the saved ones. Admins only. */
export function AdminReportsCard({
  programs,
}: {
  programs: readonly AdminProgram[];
}) {
  const t = useTranslations("adminReports");
  const reports = useAdminReports();
  const [creating, setCreating] = useState(false);
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-[24px] border border-[#e9ecef] bg-white p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id={headingId}
            className="text-[16px] font-semibold text-[#22262b]"
          >
            {t("title")}
          </h2>
          <p className="mt-1 text-[13px] text-[#676e78]">{t("description")}</p>
        </div>
        <SolidButton onClick={() => setCreating(true)}>{t("make")}</SolidButton>
      </div>

      <div className="mt-4">
        <QueryNotice isLoading={reports.isLoading} error={reports.error} />
        {reports.isLoaded && reports.total === 0 ? (
          <p className="text-[13px] text-[#858c96]">{t("none")}</p>
        ) : null}
        <ul className="divide-y divide-[#f1f3f5]">
          {reports.reports.map((report) => (
            <ReportRow key={report.id} report={report} state={reports} />
          ))}
        </ul>
        {reports.canShowAll ? (
          <div className="mt-3">
            <OutlineButton onClick={reports.showAll}>
              {t("showAll", { count: reports.total })}
            </OutlineButton>
          </div>
        ) : null}
      </div>

      {creating ? (
        <AdminReportDialog
          programs={programs}
          onClose={() => setCreating(false)}
        />
      ) : null}
      {reports.deleting ? (
        <DeleteReportDialog report={reports.deleting} state={reports} />
      ) : null}
    </section>
  );
}

function ReportRow({
  report,
  state,
}: {
  report: AdminReport;
  state: AdminReportsState;
}) {
  const t = useTranslations("adminReports");
  const locale = useLocale();
  const period = t("period", {
    from: formatCalendarDay(report.from, locale),
    to: formatCalendarDay(report.to, locale),
  });
  // Every row has the same buttons, so their names say which report they act on.
  const name = `${report.programNames}, ${period}`;

  return (
    <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-[13.5px] font-medium break-words text-[#22262b]">
          {report.programNames}
        </p>
        <p className="mt-0.5 text-[12.5px] text-[#676e78]">{period}</p>
        <p className="mt-0.5 text-[12px] text-[#858c96]">
          {t("madeBy", {
            name: report.createdBy ?? t("unknownPerson"),
            at: formatDateTime(report.createdAt, locale),
          })}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {[AdminReportFile.Pdf, AdminReportFile.Xlsx].map((file) => (
          <button
            key={file}
            type="button"
            aria-label={t(`downloadFor.${file}`, { report: name })}
            onClick={() => state.download(report, file)}
            disabled={state.isDownloading}
            className="inline-flex h-9 items-center rounded-full border border-[#e9ecef] bg-white px-3.5 text-[12.5px] font-medium text-[#22262b] disabled:opacity-50"
          >
            {t(`file.${file}`)}
          </button>
        ))}
        <button
          type="button"
          aria-label={t("deleteFor", { report: name })}
          onClick={() => state.askDelete(report)}
          className="inline-flex h-9 items-center rounded-full border border-[#e9ecef] bg-white px-3.5 text-[12.5px] font-medium text-[#c2331f]"
        >
          {t("delete")}
        </button>
      </div>
    </li>
  );
}

function DeleteReportDialog({
  report,
  state,
}: {
  report: AdminReport;
  state: AdminReportsState;
}) {
  const t = useTranslations("adminReports");
  const warningId = useId();

  return (
    <AdminOverlay
      label={t("deleteTitle")}
      describedBy={warningId}
      onClose={state.cancelDelete}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-[0_16px_48px_rgba(33,38,43,0.14)]"
      >
        <h2 className="text-[18px] font-semibold text-[#22262b]">
          {t("deleteTitle")}
        </h2>
        <p
          id={warningId}
          className="mt-2 text-[13.5px] leading-[1.5] break-words text-[#676e78]"
        >
          {t("deleteBody", { programs: report.programNames })}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          {/* Focus starts on the safe choice, so a stray Enter deletes nothing. */}
          <OutlineButton
            onClick={state.cancelDelete}
            disabled={state.isDeleting}
            autoFocus
          >
            {t("cancel")}
          </OutlineButton>
          <button
            type="button"
            onClick={state.confirmDelete}
            disabled={state.isDeleting}
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-[#d9464b] px-4 text-[12.5px] font-medium text-white disabled:opacity-50"
          >
            {state.isDeleting ? t("deleting") : t("deleteConfirm")}
          </button>
        </div>
      </div>
    </AdminOverlay>
  );
}
