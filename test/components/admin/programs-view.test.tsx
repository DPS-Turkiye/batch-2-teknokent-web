import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ProgramsView } from "@/components/admin/programs-view";
import type { AdminOverview, AdminProgram } from "@/interfaces/admin-overview";
import { ProgramStatus, ProgramType } from "@/interfaces/program";
import {
  adminInstitution,
  odtuTeknokent,
} from "@test/fixtures/program-institution";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/program-institutions", () => ({
  getInstitutions: vi.fn(() => Promise.resolve([odtuTeknokent, bilkent])),
}));

function program(overrides: Partial<AdminProgram>): AdminProgram {
  return {
    id: "program-1",
    name: "BİGG Ankara 2027",
    status: ProgramStatus.Active,
    type: ProgramType.StartupMentoring,
    createdAt: "2026-01-01T00:00:00Z",
    coordinatorId: "coordinator-1",
    coordinatorName: "Elif Demir",
    institutionId: "a1650000-0000-4000-8000-000000000001",
    startupCount: 0,
    acceptedMentorCount: 0,
    pendingMentorCount: 0,
    startups: [],
    mentors: [],
    ...overrides,
  };
}

const bilkent = adminInstitution({ id: "inst-2", name: "Bilkent Cyberpark" });

const overview: AdminOverview = {
  programs: [
    program({}),
    program({
      id: "program-2",
      name: "ODTÜ Akran 2027",
      status: ProgramStatus.Draft,
      type: ProgramType.PeerMentoring,
      coordinatorId: null,
      coordinatorName: null,
    }),
    program({
      id: "program-3",
      name: "Mentör Havuzu 2027",
      institutionId: "inst-2",
      startupCount: 0,
      acceptedMentorCount: 7,
    }),
  ],
  users: [],
  mentorships: [],
  requests: [],
  bottlenecks: [],
  meetingsLast8Weeks: 0,
  acceptedRequests: [],
};

vi.mock("@/hooks/use-admin-overview", () => ({
  ADMIN_OVERVIEW_QUERY_KEY: ["admin-overview"],
  useAdminOverview: () => ({ data: overview, isLoading: false, error: null }),
}));

describe("admin Programlar", () => {
  it("opens a program inside the admin workspace", () => {
    renderWithQueryClient(<ProgramsView />);
    expect(screen.getAllByRole("link", { name: "Aç" })[0]).toHaveAttribute(
      "href",
      "/admin/programs/program-1",
    );
  });

  it("opens the Yeni Program Oluştur wizard", () => {
    renderWithQueryClient(<ProgramsView />);
    expect(
      screen.getByRole("link", { name: "+ Yeni Program" }),
    ).toHaveAttribute("href", "/admin/programs/new");
  });

  it("labels every row with its program type and a draft as Taslak", () => {
    renderWithQueryClient(<ProgramsView />);
    expect(
      screen.getAllByText("Girişim Mentörlüğü", { selector: "span" }),
    ).toHaveLength(2);
    expect(
      screen.getByText("Akran Mentörlüğü", { selector: "span" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Taslak").length).toBeGreaterThan(0);
  });

  it("filters by program type", async () => {
    renderWithQueryClient(<ProgramsView />);
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Program türü" }),
      ProgramType.PeerMentoring,
    );
    expect(screen.getByText("ODTÜ Akran 2027")).toBeInTheDocument();
    expect(screen.queryByText("BİGG Ankara 2027")).not.toBeInTheDocument();
  });

  it("shows only drafts under the Taslak filter", async () => {
    renderWithQueryClient(<ProgramsView />);
    await userEvent.click(screen.getByRole("button", { name: /^Taslak/ }));
    expect(screen.getByText("ODTÜ Akran 2027")).toBeInTheDocument();
    expect(screen.queryByText("BİGG Ankara 2027")).not.toBeInTheDocument();
  });

  it("counts a program's mentors before any team has joined", () => {
    renderWithQueryClient(<ProgramsView />);
    const row = screen
      .getByText("Mentör Havuzu 2027")
      .closest("div[class*='border-b']");
    if (!(row instanceof HTMLElement)) throw new Error("program row missing");
    expect(within(row).getByText("7")).toBeInTheDocument();
  });

  it("narrows the list to one institution's programs", async () => {
    renderWithQueryClient(<ProgramsView />);
    const filter = await screen.findByRole("combobox", { name: "Kurum" });
    expect(screen.getByText("Mentör Havuzu 2027")).toBeInTheDocument();

    await userEvent.selectOptions(filter, "inst-2");

    expect(screen.getByText("Mentör Havuzu 2027")).toBeInTheDocument();
    expect(screen.queryByText("BİGG Ankara 2027")).not.toBeInTheDocument();
    expect(screen.queryByText("ODTÜ Akran 2027")).not.toBeInTheDocument();
  });
});
