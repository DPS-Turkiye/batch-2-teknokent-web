import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RegularMentorshipsTab } from "@/components/mentorships/regular-mentorships-tab";
import type { RegularMentorship } from "@/interfaces/regular-mentorship";
import { UserRole } from "@/interfaces/session";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

const getRegularMentorships = vi.fn();
const searchOrganizations = vi.fn();
const startRegularMentorship = vi.fn();

vi.mock("@/lib/client/mentorships", () => ({
  getRegularMentorships: (...args: unknown[]) => getRegularMentorships(...args),
  searchOrganizations: (...args: unknown[]) => searchOrganizations(...args),
  startRegularMentorship: (...args: unknown[]) =>
    startRegularMentorship(...args),
}));

function mentorship(
  overrides: Partial<RegularMentorship> = {},
): RegularMentorship {
  return {
    id: "m-1",
    mentorId: "mentor-1",
    mentorName: "Leyla Aksoy",
    organizationId: "org-1",
    organizationName: "Döngü",
    status: "ACTIVE",
    startDate: "2026-09-01",
    endDate: "2026-12-20",
    daysPerWeek: 1,
    goals: null,
    goalItems: [
      { id: "g-1", title: "PMF", done: true, sortOrder: 0 },
      { id: "g-2", title: "GTM", done: false, sortOrder: 1 },
    ],
    progressPercent: 50,
    ...overrides,
  };
}

describe("RegularMentorshipsTab", () => {
  beforeEach(() => {
    getRegularMentorships.mockReset();
    searchOrganizations.mockReset();
    startRegularMentorship.mockReset();
    getRegularMentorships.mockResolvedValue([mentorship()]);
    searchOrganizations.mockResolvedValue([
      { id: "org-2", name: "Nova Labs" },
      { id: "org-3", name: "Orbit AI" },
    ]);
  });

  it("reads in English", async () => {
    getRegularMentorships.mockResolvedValue([mentorship({ daysPerWeek: 2 })]);
    renderWithQueryClient(
      <InLocale locale="en">
        <RegularMentorshipsTab role={UserRole.Mentee} />
      </InLocale>,
    );

    expect(
      await screen.findByText("Leyla Aksoy · 2 days a week"),
    ).toBeInTheDocument();
    expect(screen.getByText("Sep 1, 2026 – Dec 20, 2026")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
  });

  it("lists regular mentorships with progress", async () => {
    renderWithQueryClient(
      <RegularMentorshipsTab role={UserRole.Mentor} canStart />,
    );

    expect(
      await screen.findByRole("heading", { name: "Düzenli mentorluklar" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Döngü")).toBeInTheDocument();
    expect(screen.getByText("%50")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Düzenli mentorluk başlat" }),
    ).toBeInTheDocument();
  });

  it("shows the shared empty state with the start action when there are none", async () => {
    const user = userEvent.setup();
    getRegularMentorships.mockResolvedValue([]);
    renderWithQueryClient(
      <RegularMentorshipsTab role={UserRole.Mentor} canStart />,
    );

    const card = (
      await screen.findByRole("heading", {
        name: "Düzenli mentorluğunuz bulunmamaktadır.",
      })
    ).parentElement;
    if (!card) throw new Error("the empty title is not inside a card");
    expect(card).toHaveClass("border-dashed");
    expect(
      screen.queryByRole("heading", { name: "Düzenli mentorluklar" }),
    ).not.toBeInTheDocument();

    await user.click(
      within(card).getByRole("button", {
        name: "Düzenli mentorluk başlat",
      }),
    );
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("shows a mentee's empty state without a start action", async () => {
    getRegularMentorships.mockResolvedValue([]);
    renderWithQueryClient(<RegularMentorshipsTab role={UserRole.Mentee} />);

    expect(
      await screen.findByRole("heading", {
        name: "Düzenli mentorluğunuz bulunmamaktadır.",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("filters startups in the start dialog", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <RegularMentorshipsTab role={UserRole.Mentor} canStart />,
    );

    await user.click(
      await screen.findByRole("button", { name: "Düzenli mentorluk başlat" }),
    );
    const dialog = await screen.findByRole("dialog");
    const search = within(dialog).getByPlaceholderText("Startup adı...");
    await user.type(search, "Orbit");
    expect(within(dialog).getByText("Orbit AI")).toBeInTheDocument();
    expect(within(dialog).queryByText("Nova Labs")).not.toBeInTheDocument();
  });

  it("submits selected start and end dates", async () => {
    const user = userEvent.setup();
    startRegularMentorship.mockResolvedValue(mentorship());
    renderWithQueryClient(
      <RegularMentorshipsTab role={UserRole.Mentor} canStart />,
    );

    await user.click(
      await screen.findByRole("button", { name: "Düzenli mentorluk başlat" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByText("Nova Labs"));

    const startInput = within(dialog).getByLabelText("Başlangıç tarihi");
    const endInput = within(dialog).getByLabelText("Bitiş tarihi");
    await user.clear(startInput);
    await user.type(startInput, "2026-10-01");
    await user.clear(endInput);
    await user.type(endInput, "2026-12-15");

    await user.click(within(dialog).getByRole("button", { name: "Başlat" }));

    expect(startRegularMentorship).toHaveBeenCalledWith(
      {
        organizationId: "org-2",
        startDate: "2026-10-01",
        endDate: "2026-12-15",
        daysPerWeek: 1,
      },
      expect.anything(),
    );
  });
});

it("shows the program recorded on an existing mentorship", async () => {
  getRegularMentorships.mockResolvedValue([
    mentorship({ programId: "program-1", programName: "Growth Circuit 2026" }),
  ]);
  renderWithQueryClient(<RegularMentorshipsTab role={UserRole.Mentor} />);
  expect(await screen.findByText("Growth Circuit 2026")).toBeInTheDocument();
});
