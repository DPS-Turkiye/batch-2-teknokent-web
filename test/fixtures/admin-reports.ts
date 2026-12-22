import type { AdminReport } from "@/interfaces/admin-report";

export function adminReport(overrides: Partial<AdminReport> = {}): AdminReport {
  return {
    id: "report-1",
    programNames: "Atlas Girişim Programı, Kuzey Hızlandırma",
    from: "2026-10-01",
    to: "2026-12-22",
    note: null,
    includeScores: true,
    includeComments: true,
    createdBy: "Deniz Arslan",
    createdAt: "2026-12-22T09:00:00Z",
    ...overrides,
  };
}
