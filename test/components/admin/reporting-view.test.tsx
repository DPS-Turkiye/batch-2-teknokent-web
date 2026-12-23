import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ReportingView } from "@/components/admin/reporting-view";
import { useProgramMeetingRatings } from "@/hooks/use-program-report";
import { getInstitutions } from "@/lib/client/program-institutions";
import {
  adminInstitution,
  odtuTeknokent,
} from "@test/fixtures/program-institution";
import {
  meetingFeedbackState,
  programMeetingRatings,
  reportOverview,
} from "@test/fixtures/program-report";
import { successQuery } from "@test/mocks/query-results";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/hooks/use-admin-overview", () => ({
  useAdminOverview: () => ({
    data: reportOverview(),
    isLoading: false,
    error: null,
  }),
}));

vi.mock("@/lib/client/program-institutions", () => ({
  getInstitutions: vi.fn(),
}));

vi.mock("@/lib/client/admin-reports", () => ({
  getAdminReports: vi.fn(() => Promise.resolve([])),
}));

vi.mock("@/hooks/use-program-report", () => ({
  useProgramMeetingRatings: vi.fn(),
  useProgramMeetingFeedback: () => meetingFeedbackState(),
}));

describe("admin Raporlama", () => {
  beforeEach(() => {
    vi.mocked(useProgramMeetingRatings).mockReturnValue(
      successQuery(programMeetingRatings()),
    );
    vi.mocked(getInstitutions).mockResolvedValue([odtuTeknokent]);
  });

  it("offers the official report above the figures of one program", () => {
    renderWithQueryClient(<ReportingView />);

    expect(
      screen.getByRole("region", { name: "Resmî raporlar" }),
    ).toBeInTheDocument();
  });

  it("fills Memnuniyet from the post-meeting ratings and shows them in detail", () => {
    renderWithQueryClient(<ReportingView />);

    expect(screen.getByText("4,3/5")).toBeInTheDocument();
    expect(
      screen.getByText("9/12 görüşme değerlendirildi"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Görüşme değerlendirmeleri" }),
    ).toBeInTheDocument();
    expect(useProgramMeetingRatings).toHaveBeenCalledWith(
      "program-1",
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    );
  });

  it("reads in English", () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <ReportingView />
      </InLocale>,
    );

    expect(screen.getByText("4.3/5")).toBeInTheDocument();
    expect(screen.getByText("9/12 meetings rated")).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Meeting ratings" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "System activity" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Next steps got clearer")).toBeInTheDocument();
  });

  it("lets the admin pick any program and see Sistem Aktivitesi", () => {
    renderWithQueryClient(<ReportingView />);

    expect(screen.getByLabelText("Program")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sistem Aktivitesi" }),
    ).toBeInTheDocument();
  });

  it("shows no Kurum filter while ODTÜ Teknokent is the only institution", async () => {
    renderWithQueryClient(<ReportingView />);

    await vi.waitFor(() => expect(getInstitutions).toHaveBeenCalled());
    expect(screen.queryByLabelText("Kurum")).not.toBeInTheDocument();
  });

  it("narrows the program choice to the chosen institution", async () => {
    const overview = reportOverview();
    const first = overview.programs[0];
    if (!first) throw new Error("no program in the fixture");
    vi.mocked(getInstitutions).mockResolvedValue([
      odtuTeknokent,
      adminInstitution({ id: "inst-2", name: "Bilkent Cyberpark" }),
    ]);
    const user = userEvent.setup();
    renderWithQueryClient(<ReportingView />);

    const filter = await screen.findByLabelText("Kurum");
    expect(screen.getByLabelText("Program")).toHaveDisplayValue(first.name);
    await user.selectOptions(filter, "inst-2");

    expect(screen.getByLabelText("Program")).not.toHaveDisplayValue(first.name);
    expect(screen.getByText("Program yok")).toBeInTheDocument();
    await user.selectOptions(filter, "");
    expect(screen.getByLabelText("Program")).toHaveDisplayValue(first.name);
  });
});
