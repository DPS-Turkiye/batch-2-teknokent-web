import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MentorProgramApplications } from "@/components/auth/mentor-program-applications";
import { useMentorProgramApplications } from "@/hooks/use-mentor-program-applications";
import { ProgramMentorStatus } from "@/interfaces/program";

vi.mock("@/hooks/use-mentor-program-applications", () => ({
  useMentorProgramApplications: vi.fn(),
}));

function mockApplications(
  overrides: Partial<ReturnType<typeof useMentorProgramApplications>> = {},
) {
  vi.mocked(useMentorProgramApplications).mockReturnValue({
    applications: [],
    isLoading: false,
    isError: false,
    ...overrides,
  });
}

beforeEach(() => vi.clearAllMocks());

describe("MentorProgramApplications", () => {
  it("shows each program's own decision", () => {
    mockApplications({
      applications: [
        {
          programId: "p1",
          programName: "Build",
          status: ProgramMentorStatus.Accepted,
          appliedAt: "2026-12-01T09:00:00Z",
          decidedAt: "2026-12-02T09:00:00Z",
        },
        {
          programId: "p2",
          programName: "Growth",
          status: ProgramMentorStatus.Pending,
          appliedAt: "2026-12-01T09:00:00Z",
          decidedAt: null,
        },
        {
          programId: "p3",
          programName: "Scale",
          status: ProgramMentorStatus.Rejected,
          appliedAt: "2026-12-01T09:00:00Z",
          decidedAt: "2026-12-03T09:00:00Z",
        },
      ],
    });

    render(<MentorProgramApplications />);

    const rows = within(
      screen.getByRole("region", { name: "Program başvuruların" }),
    ).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "BuildKabul edildi",
      "GrowthKoordinatör onayı bekleniyor",
      "ScaleKabul edilmedi",
    ]);
  });

  it("says so while loading, on a failed read and with no application", () => {
    mockApplications({ isLoading: true });
    const { rerender } = render(<MentorProgramApplications />);
    expect(screen.getByText("Yükleniyor...")).toBeInTheDocument();

    mockApplications({ isError: true });
    rerender(<MentorProgramApplications />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Program başvuruların yüklenemedi.",
    );

    mockApplications();
    rerender(<MentorProgramApplications />);
    expect(
      screen.getByText("Henüz bir programa başvurmadın."),
    ).toBeInTheDocument();
  });
});
