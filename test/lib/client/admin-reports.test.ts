import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminReportFile } from "@/interfaces/admin-report";
import {
  createAdminReport,
  deleteAdminReport,
  downloadAdminReport,
  getAdminReports,
} from "@/lib/client/admin-reports";
import { backendHttp } from "@/lib/client/backend-http";
import { downloadBackendFile } from "@/lib/client/download";
import { UPLOAD_TIMEOUT_MS } from "@/lib/http-client";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);
vi.mock("@/lib/client/download", () => ({ downloadBackendFile: vi.fn() }));

const payload = {
  programIds: ["program-1"],
  from: "2026-10-01",
  to: "2026-12-22",
  note: null,
  includeScores: true,
  includeComments: false,
};

const calls: ClientCall[] = [
  {
    title: "getAdminReports lists the saved reports",
    call: () => getAdminReports(),
    method: "get",
    args: ["/api/admin/reports"],
  },
  {
    title: "createAdminReport waits longer, for both files to be written",
    call: () => createAdminReport(payload),
    method: "post",
    args: ["/api/admin/reports", payload, { timeout: UPLOAD_TIMEOUT_MS }],
  },
  {
    title: "deleteAdminReport deletes the report in the path",
    call: () => deleteAdminReport("report/1"),
    method: "delete",
    args: ["/api/admin/reports/report%2F1"],
    returnsNothing: true,
  },
];

describe("official reports client, straight to the backend", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  itSendsEachClientCall(calls, backendHttp);

  it("downloads either file of a report", async () => {
    await downloadAdminReport(
      { id: "report/1", from: "2026-10-01", to: "2026-12-22" },
      AdminReportFile.Pdf,
    );

    expect(downloadBackendFile).toHaveBeenCalledWith(
      "/api/admin/reports/report%2F1/pdf",
      {},
      "menton-rapor-2026-10-01-2026-12-22.pdf",
    );
  });
});
