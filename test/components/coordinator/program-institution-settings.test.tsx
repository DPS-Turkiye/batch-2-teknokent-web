import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { usePathname } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramSettingsView } from "@/components/coordinator/program-settings-view";
import { ProgramLifecycle } from "@/interfaces/coordinator-program";
import { ClientApiError } from "@/lib/client/api";
import { getCoordinatorProgram } from "@/lib/client/coordinator-programs";
import {
  getInstitutions,
  moveProgramToInstitution,
} from "@/lib/client/program-institutions";
import { coordinatorProgramDetail } from "@test/fixtures/coordinator-programs";
import {
  adminInstitution,
  odtuTeknokent,
} from "@test/fixtures/program-institution";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("next/navigation", () => ({
  usePathname: vi.fn(() => "/admin/programs/program-1/settings"),
}));

vi.mock("@/lib/client/coordinator-programs", () => ({
  getCoordinatorProgram: vi.fn(),
  updateCoordinatorProgram: vi.fn(),
  replaceCoordinatorProgramPhases: vi.fn(),
  setCoordinatorProgramArchived: vi.fn(),
  addProgramCoordinator: vi.fn(),
  removeProgramCoordinator: vi.fn(),
  getProgramTeams: vi.fn(),
  getProgramEligibleEmails: vi.fn(),
  addProgramEligibleEmails: vi.fn(),
  removeProgramEligibleEmail: vi.fn(),
}));

vi.mock("@/lib/client/program-institutions", () => ({
  getInstitutions: vi.fn(),
  moveProgramToInstitution: vi.fn(),
}));

const bilkent = adminInstitution({ id: "inst-2", name: "Bilkent Cyberpark" });

function programUnder(
  institution: typeof odtuTeknokent | null,
  lifecycle = ProgramLifecycle.Active,
) {
  const detail = coordinatorProgramDetail();
  return {
    ...detail,
    program: { ...detail.program, institution, lifecycle },
  };
}

describe("a program's Kurum in its settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(usePathname).mockReturnValue(
      "/admin/programs/program-1/settings",
    );
    vi.mocked(getInstitutions).mockResolvedValue([odtuTeknokent, bilkent]);
    vi.mocked(getCoordinatorProgram).mockResolvedValue(
      programUnder(odtuTeknokent),
    );
  });

  it("lets the admin move the program to another institution", async () => {
    vi.mocked(moveProgramToInstitution).mockResolvedValue(bilkent);
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    const select = await screen.findByRole("combobox", { name: "Kurum" });
    await screen.findByRole("option", { name: "Bilkent Cyberpark" });
    expect(select).toHaveValue(odtuTeknokent.id);
    const move = screen.getByRole("button", { name: "Kurumu değiştir" });
    expect(move).toBeDisabled();

    await user.selectOptions(select, "inst-2");
    await user.click(move);

    expect(moveProgramToInstitution).toHaveBeenCalledWith(
      "program-1",
      "inst-2",
    );
    expect(
      await screen.findByText("Program Bilkent Cyberpark altına taşındı."),
    ).toBeInTheDocument();
    // Before and after the program is read again, the select keeps showing where it went.
    expect(select).toHaveValue("inst-2");
    expect(move).toBeDisabled();
  });

  it("reads an older backend's missing institution as ODTÜ Teknokent", async () => {
    vi.mocked(getCoordinatorProgram).mockResolvedValue(programUnder(null));
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    await screen.findByRole("option", { name: "Bilkent Cyberpark" });
    expect(screen.getByRole("combobox", { name: "Kurum" })).toHaveValue(
      odtuTeknokent.id,
    );
    expect(
      screen.getByRole("button", { name: "Kurumu değiştir" }),
    ).toBeDisabled();
  });

  it("shows the backend's reason when the move is refused", async () => {
    vi.mocked(moveProgramToInstitution).mockRejectedValue(
      new ClientApiError("Kurum bulunamadı.", 404),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);
    await screen.findByRole("option", { name: "Bilkent Cyberpark" });

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Kurum" }),
      "inst-2",
    );
    await user.click(screen.getByRole("button", { name: "Kurumu değiştir" }));

    expect(await screen.findByText("Kurum bulunamadı.")).toBeInTheDocument();
  });

  it("keeps an archived program where it is", async () => {
    vi.mocked(getCoordinatorProgram).mockResolvedValue(
      programUnder(odtuTeknokent, ProgramLifecycle.Completed),
    );
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    expect(
      await screen.findByRole("combobox", { name: "Kurum" }),
    ).toBeDisabled();
  });

  it("says so when the institutions cannot be read", async () => {
    vi.mocked(getInstitutions).mockRejectedValue(new Error("down"));
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    expect(await screen.findByText("Kurumlar okunamadı.")).toBeInTheDocument();
  });

  it("shows coordinators no Kurum row and never reads the admin's list", async () => {
    vi.mocked(usePathname).mockReturnValue(
      "/coordinator/programs/program-1/settings",
    );
    renderWithQueryClient(<ProgramSettingsView programId="program-1" />);

    await screen.findByRole("button", { name: "Değişiklikleri kaydet" });
    expect(screen.queryByRole("combobox", { name: "Kurum" })).toBeNull();
    expect(getInstitutions).not.toHaveBeenCalled();
  });
});
