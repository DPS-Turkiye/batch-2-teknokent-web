import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AdminReportsCard } from "@/components/admin/admin-reports-card";
import { AdminReportFile, type AdminReport } from "@/interfaces/admin-report";
import {
  createAdminReport,
  deleteAdminReport,
  downloadAdminReport,
  getAdminReports,
} from "@/lib/client/admin-reports";
import { ClientApiError } from "@/lib/client/api";
import { adminProgram } from "@test/fixtures/admin-programs";
import { adminReport } from "@test/fixtures/admin-reports";
import { freezeDate, InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/admin-reports", () => ({
  getAdminReports: vi.fn(),
  createAdminReport: vi.fn(),
  deleteAdminReport: vi.fn(),
  downloadAdminReport: vi.fn(),
}));

const programs = [
  adminProgram({ id: "atlas", name: "Atlas", startDate: "2026-10-01" }),
  adminProgram({ id: "kuzey", name: "Kuzey", startDate: "2026-09-15" }),
];

async function openForm() {
  const user = userEvent.setup();
  renderWithQueryClient(<AdminReportsCard programs={programs} />);
  await user.click(screen.getByRole("button", { name: "Rapor oluştur" }));
  return {
    user,
    dialog: within(screen.getByRole("dialog", { name: "Rapor oluştur" })),
  };
}

describe("Raporlama → Resmî raporlar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    freezeDate("2026-12-22T09:00:00Z");
    vi.mocked(getAdminReports).mockResolvedValue([adminReport()]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("chooses no program for the admin, and fills the days from the chosen ones", async () => {
    vi.mocked(createAdminReport).mockResolvedValue(adminReport());
    const { user, dialog } = await openForm();

    expect(dialog.getByRole("checkbox", { name: "Atlas" })).not.toBeChecked();
    expect(dialog.getByRole("checkbox", { name: "Kuzey" })).not.toBeChecked();
    expect(dialog.getByRole("button", { name: "Oluştur" })).toBeDisabled();
    expect(dialog.getByRole("status")).toHaveTextContent(
      "En az bir program seç.",
    );

    await user.click(dialog.getByRole("checkbox", { name: "Atlas" }));
    expect(dialog.getByLabelText("Başlangıç")).toHaveValue("2026-10-01");
    await user.click(dialog.getByRole("checkbox", { name: "Kuzey" }));
    expect(dialog.getByLabelText("Başlangıç")).toHaveValue("2026-09-15");
    expect(dialog.getByLabelText("Bitiş")).toHaveValue("2026-12-22");

    await user.type(dialog.getByLabelText(/Rapor notu/), "Yönetim toplantısı");
    await user.click(dialog.getByRole("switch", { name: /Yorumlar/ }));
    await user.click(dialog.getByRole("button", { name: "Oluştur" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(vi.mocked(createAdminReport).mock.calls[0]?.[0]).toEqual({
      programIds: ["atlas", "kuzey"],
      from: "2026-09-15",
      to: "2026-12-22",
      note: "Yönetim toplantısı",
      includeScores: true,
      includeComments: false,
    });
    expect(await screen.findByText("Rapor oluşturuldu.")).toBeInTheDocument();
    // The list is read again, for the new report.
    expect(getAdminReports).toHaveBeenCalledTimes(2);
  });

  it("keeps the start day the admin set when another program is chosen", async () => {
    const { user, dialog } = await openForm();

    await user.click(dialog.getByRole("checkbox", { name: "Atlas" }));
    const from = dialog.getByLabelText("Başlangıç");
    await user.clear(from);
    await user.type(from, "2026-11-05");
    await user.click(dialog.getByRole("checkbox", { name: "Kuzey" }));

    expect(from).toHaveValue("2026-11-05");
  });

  it("keeps the form open with the backend's reason when the report cannot be made", async () => {
    vi.mocked(createAdminReport).mockRejectedValue(
      new ClientApiError("Sunucu şu an yanıt vermiyor.", 503),
    );
    const { user, dialog } = await openForm();

    await user.click(dialog.getByRole("checkbox", { name: "Atlas" }));
    await user.click(dialog.getByRole("button", { name: "Oluştur" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "Sunucu şu an yanıt vermiyor.",
    );
    // The report may have been made all the same, as after a timeout.
    await waitFor(() => expect(getAdminReports).toHaveBeenCalledTimes(2));
  });

  it("stays open until the report is made, so its answer cannot close a newer form", async () => {
    let finish: (report: AdminReport) => void = () => undefined;
    vi.mocked(createAdminReport).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { user, dialog } = await openForm();

    await user.click(dialog.getByRole("checkbox", { name: "Atlas" }));
    await user.click(dialog.getByRole("button", { name: "Oluştur" }));
    expect(dialog.getByRole("button", { name: "Vazgeç" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    finish(adminReport());
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(createAdminReport).toHaveBeenCalledTimes(1);
  });

  it("gives the focus back to the button when the form is closed", async () => {
    const { user, dialog } = await openForm();

    expect(dialog.getByRole("checkbox", { name: "Atlas" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rapor oluştur" })).toHaveFocus();
  });

  it("downloads either file of a saved report", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<AdminReportsCard programs={programs} />);

    expect(
      await screen.findByText("1 Eki 2026 – 22 Ara 2026"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^PDF indir/ }));
    expect(downloadAdminReport).toHaveBeenLastCalledWith(
      adminReport(),
      AdminReportFile.Pdf,
    );
    await user.click(screen.getByRole("button", { name: /^Excel indir/ }));
    expect(downloadAdminReport).toHaveBeenLastCalledWith(
      adminReport(),
      AdminReportFile.Xlsx,
    );
  });

  it("says why a download failed", async () => {
    vi.mocked(downloadAdminReport).mockRejectedValue(
      new ClientApiError("Rapor bulunamadı.", 404),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<AdminReportsCard programs={programs} />);

    await user.click(await screen.findByRole("button", { name: /^PDF indir/ }));

    expect(await screen.findByText("Rapor bulunamadı.")).toBeInTheDocument();
  });

  it("deletes a report only after a confirm that starts on the safe choice", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<AdminReportsCard programs={programs} />);

    const ask = await screen.findByRole("button", { name: /^Raporu sil:/ });
    await user.click(ask);
    expect(screen.getByRole("button", { name: "Vazgeç" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(deleteAdminReport).not.toHaveBeenCalled();

    vi.mocked(getAdminReports).mockResolvedValue([]);
    await user.click(ask);
    await user.click(screen.getByRole("button", { name: "Raporu sil" }));

    expect(deleteAdminReport).toHaveBeenCalledWith("report-1");
    expect(
      await screen.findByText("Henüz oluşturulmuş rapor yok."),
    ).toBeInTheDocument();
  });

  it("reads the list again when a delete fails, and says why", async () => {
    vi.mocked(deleteAdminReport).mockRejectedValue(
      new ClientApiError("Rapor bulunamadı.", 404),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<AdminReportsCard programs={programs} />);

    await user.click(
      await screen.findByRole("button", { name: /^Raporu sil:/ }),
    );
    await user.click(screen.getByRole("button", { name: "Raporu sil" }));

    expect(await screen.findByText("Rapor bulunamadı.")).toBeInTheDocument();
    await waitFor(() => expect(getAdminReports).toHaveBeenCalledTimes(2));
  });

  it("shows the latest three until asked for all, and a report whose maker is gone", async () => {
    vi.mocked(getAdminReports).mockResolvedValue(
      ["A", "B", "C", "D"].map((name) =>
        adminReport({ id: name, programNames: name, createdBy: null }),
      ),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<AdminReportsCard programs={programs} />);

    expect(await screen.findByText("C")).toBeInTheDocument();
    expect(screen.queryByText("D")).not.toBeInTheDocument();
    expect(screen.getAllByText(/Silinmiş kullanıcı/)).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Tümünü göster (4)" }));
    expect(screen.getByText("D")).toBeInTheDocument();
  });

  it("reads in English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <AdminReportsCard programs={programs} />
      </InLocale>,
    );

    expect(
      screen.getByRole("button", { name: "Make a report" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: /^Delete report:/ }),
    ).toBeInTheDocument();
  });
});
