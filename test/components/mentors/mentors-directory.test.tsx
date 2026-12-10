import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { MentorsDirectory } from "@/components/mentors/mentors-directory";
import { MentorRequestBlock } from "@/interfaces/mentor";
import { mentorProfile } from "@test/fixtures/mentors";
import { renderWithQueryClient } from "@test/test-utils";

const individualProgram = vi.hoisted(() => ({ individual: false }));
vi.mock("@/hooks/use-individual-program", () => ({
  useIndividualProgram: () => ({ ...individualProgram, isLoading: false }),
}));

const leyla = {
  ...mentorProfile,
  id: "mentor-leyla",
  fullName: "Leyla Aksoy",
  initials: "LA",
  professionalTitle: "Growth Lead",
  company: "Peak Games",
  specialties: ["Büyüme", "Pazarlama"],
  sectorExperience: "Oyun",
  experienceLevel: "Growth",
  startupStages: "Series A",
};

describe("MentorsDirectory", () => {
  it("lists mentors as profile rows without a mentee-capacity badge", () => {
    renderWithQueryClient(
      <MentorsDirectory mentors={[mentorProfile, leyla]} />,
    );

    expect(
      screen.getByRole("link", { name: /Dr. Kemal Arslan/ }),
    ).toHaveAttribute("href", `/mentors/${mentorProfile.id}`);
    expect(
      screen.getByText("Kullanıcı araştırması & MVP testi"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Maks\./)).not.toBeInTheDocument();
    expect(screen.queryByText(/mentee/i)).not.toBeInTheDocument();
  });

  it("filters the list from the search bar", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <MentorsDirectory mentors={[mentorProfile, leyla]} />,
    );

    await user.type(
      screen.getByRole("searchbox", { name: /Mentör ara/ }),
      "peak",
    );

    expect(screen.getByText("Leyla Aksoy")).toBeInTheDocument();
    expect(screen.queryByText("Dr. Kemal Arslan")).not.toBeInTheDocument();
  });

  it("says when search has no matches", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<MentorsDirectory mentors={[mentorProfile]} />);

    await user.type(
      screen.getByRole("searchbox", { name: /Mentör ara/ }),
      "xyzzy",
    );

    expect(
      screen.getByText("Aramanıza uyan mentör bulunamadı."),
    ).toBeInTheDocument();
  });

  it("shows a load error", () => {
    renderWithQueryClient(<MentorsDirectory mentors={[]} error="boom" />);

    expect(screen.getByRole("alert")).toHaveTextContent("boom");
    expect(
      screen.getByText("Henüz listelenecek mentör yok."),
    ).toBeInTheDocument();
  });

  it("calls the stage filter Sınıf for students, whose mentors list class years", () => {
    individualProgram.individual = true;
    renderWithQueryClient(<MentorsDirectory mentors={[mentorProfile]} />);
    individualProgram.individual = false;

    expect(screen.getByRole("combobox", { name: "Sınıf" })).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Girişim aşaması" }),
    ).not.toBeInTheDocument();
  });

  it("marks a full mentor, who can still be looked at", () => {
    renderWithQueryClient(
      <MentorsDirectory
        mentors={[
          { ...mentorProfile, requestBlock: MentorRequestBlock.Full },
          { ...leyla, requestBlock: null },
        ]}
      />,
    );

    expect(
      screen.getByRole("link", { name: /Dr\. Kemal Arslan.*Kontenjanı dolu/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Leyla Aksoy/ }),
    ).not.toHaveTextContent("Kontenjanı dolu");
  });
});
