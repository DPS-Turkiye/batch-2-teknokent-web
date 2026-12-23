import type {
  AdminReport,
  AdminReportFile,
  CreateAdminReportPayload,
} from "@/interfaces/admin-report";
import { adminReportFilename } from "@/lib/admin-report";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { downloadBackendFile } from "@/lib/client/download";
import { UPLOAD_TIMEOUT_MS } from "@/lib/http-client";

const REPORTS_URL = "/api/admin/reports";

function reportUrl(reportId: string) {
  return `${REPORTS_URL}/${encodeURIComponent(reportId)}`;
}

export async function getAdminReports() {
  return requireSuccess(await backendHttp.get<AdminReport[]>(REPORTS_URL));
}

export async function createAdminReport(payload: CreateAdminReportPayload) {
  return requireSuccess(
    // Both files are written before the answer, which can outlast the default timeout for many programs.
    await backendHttp.post<AdminReport>(REPORTS_URL, payload, {
      timeout: UPLOAD_TIMEOUT_MS,
    }),
  );
}

export async function deleteAdminReport(reportId: string) {
  requireSuccess(await backendHttp.delete(reportUrl(reportId)));
}

export async function downloadAdminReport(
  report: Pick<AdminReport, "id" | "from" | "to">,
  file: AdminReportFile,
) {
  await downloadBackendFile(
    `${reportUrl(report.id)}/${file}`,
    {},
    adminReportFilename(report, file),
  );
}
