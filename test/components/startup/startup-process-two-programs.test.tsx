import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StartupProcessView } from "@/components/startup/startup-process-view";
import { getMyAttendance } from "@/lib/client/program-attendance";
import { getMyWeekMaterials } from "@/lib/client/program-week-materials";
import {
  getProgramThisWeek,
  getProgramWeeksSoFar,
} from "@/lib/client/program-weeks";
import { getOrganizationPrograms } from "@/lib/client/programs";
import { getStartupProcess } from "@/lib/client/startup-process";
import { organizationProgram } from "@test/fixtures/organization-programs";
import { attendanceStatus } from "@test/fixtures/program-attendance";
import {
  planWeek,
  thisWeek,
  weekSoFar,
  weeksSoFar,
} from "@test/fixtures/program-week";
import { startupProcess } from "@test/fixtures/startup-process";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/components/startup/startup-page-frame", () => ({
  StartupPageFrame: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  startupPrimaryActionClass: "",
}));
vi.mock("@/lib/client/program-attendance", () => ({
  getMyAttendance: vi.fn(),
}));
vi.mock("@/lib/client/program-week-materials", () => ({
  downloadMyWeekMaterial: vi.fn(),
  getMyWeekMaterials: vi.fn(),
}));
vi.mock("@/lib/client/program-weeks", () => ({
  getProgramThisWeek: vi.fn(),
  getProgramWeeksSoFar: vi.fn(),
}));
vi.mock("@/lib/client/programs", () => ({ getOrganizationPrograms: vi.fn() }));
vi.mock("@/lib/client/startup-process", () => ({ getStartupProcess: vi.fn() }));

const alpha = organizationProgram("p-1", "Alpha");
const beta = organizationProgram("p-2", "Beta");

beforeEach(() => {
  vi.mocked(getStartupProcess).mockResolvedValue(startupProcess());
  vi.mocked(getMyAttendance).mockReset().mockResolvedValue(attendanceStatus());
  vi.mocked(getMyWeekMaterials).mockReset().mockResolvedValue([]);
  vi.mocked(getProgramThisWeek)
    .mockReset()
    .mockRejectedValue(new Error("offline"));
  vi.mocked(getProgramWeeksSoFar)
    .mockReset()
    .mockResolvedValue(weeksSoFar({ currentWeek: 2, weeks: [weekSoFar(1)] }));
});

describe("Süreç for a startup in two programs", () => {
  it("shows the week, past weeks and attendance of each, the chosen one first", async () => {
    vi.mocked(getOrganizationPrograms).mockResolvedValue({
      programs: [alpha, beta],
      activeProgramId: "p-2",
    });
    renderWithQueryClient(<StartupProcessView />);

    for (const name of ["Alpha", "Beta"]) {
      expect(
        await screen.findByRole("region", {
          name: `Bu haftaki yoklaman · ${name}`,
        }),
      ).toBeInTheDocument();
    }
    await screen.findByRole("region", { name: "Geçmiş haftalar · Alpha" });
    expect(
      screen
        .getAllByRole("region", { name: /^Geçmiş haftalar/ })
        .map((region) => region.getAttribute("aria-labelledby"))
        .map((id) => document.getElementById(id ?? "")?.textContent),
    ).toEqual(["Geçmiş haftalar · Beta", "Geçmiş haftalar · Alpha"]);
    expect(
      screen.getByRole("region", { name: "Bu hafta · Alpha" }),
    ).toBeInTheDocument();
    for (const load of [
      getMyAttendance,
      getMyWeekMaterials,
      getProgramThisWeek,
      getProgramWeeksSoFar,
    ]) {
      expect(load).toHaveBeenCalledWith("p-1");
      expect(load).toHaveBeenCalledWith("p-2");
    }
  });

  it("names each program's week card apart when both weeks have the same title", async () => {
    vi.mocked(getProgramThisWeek).mockResolvedValue(
      thisWeek({ plan: planWeek({ title: "Keşif" }) }),
    );
    vi.mocked(getOrganizationPrograms).mockResolvedValue({
      programs: [alpha, beta],
      activeProgramId: "p-1",
    });
    renderWithQueryClient(<StartupProcessView />);

    for (const name of ["Alpha", "Beta"]) {
      expect(
        await screen.findByRole("region", {
          name: `Bu hafta · ${name} Keşif`,
        }),
      ).toBeInTheDocument();
    }
  });

  it("stays as it was for a startup in one program", async () => {
    vi.mocked(getOrganizationPrograms).mockResolvedValue({
      programs: [alpha],
      activeProgramId: "p-1",
    });
    renderWithQueryClient(<StartupProcessView />);

    expect(
      await screen.findByRole("region", { name: "Geçmiş haftalar" }),
    ).toBeInTheDocument();
    expect(
      await screen.findAllByRole("region", { name: /^Bu haftaki yoklaman/ }),
    ).toHaveLength(1);
    expect(screen.queryByText(/Alpha/)).not.toBeInTheDocument();
    expect(vi.mocked(getMyAttendance).mock.calls).toEqual([[null]]);
  });
});
