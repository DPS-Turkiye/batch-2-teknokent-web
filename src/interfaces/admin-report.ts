/** An official report an admin made; its files stay as they were made, whatever changes later. */
export type AdminReport = {
  id: string;
  /** Comma-separated, as they were named when the report was made. */
  programNames: string;
  /** yyyy-mm-dd, both days included. */
  from: string;
  to: string;
  note: string | null;
  includeScores: boolean;
  includeComments: boolean;
  /** Null once the account that made it is gone. */
  createdBy: string | null;
  createdAt: string;
};

export type CreateAdminReportPayload = {
  programIds: string[];
  from: string;
  to: string;
  note: string | null;
  includeScores: boolean;
  includeComments: boolean;
};

/** A report's two files; also the last path segment of the download. */
export enum AdminReportFile {
  Pdf = "pdf",
  Xlsx = "xlsx",
}
