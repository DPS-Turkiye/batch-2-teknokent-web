import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  MenteePictureLink,
  MentorPictureLink,
  ProfilePictureLink,
  StaffPictureLink,
} from "@/components/people/profile-picture-link";

const menteeHref =
  vi.fn<
    (person: {
      userId: string;
      organizationId: string | null | undefined;
    }) => string | null
  >();
const staffHref = vi.fn<(userId: string) => string>();

vi.mock("@/hooks/use-profile-picture-links", () => ({
  useMenteePictureHref: () => menteeHref,
}));
vi.mock("@/hooks/use-person-profile-href", () => ({
  usePersonProfileHref: () => staffHref,
}));

const picture = <span data-testid="picture">EK</span>;

describe("ProfilePictureLink", () => {
  it("opens the profile from a focusable link named for the person", () => {
    render(
      <ProfilePictureLink href="/people/p-1" name="Elif Kaya">
        {picture}
      </ProfilePictureLink>,
    );

    const link = screen.getByRole("link", { name: "Elif Kaya profilini aç" });
    expect(link).toHaveAttribute("href", "/people/p-1");
    link.focus();
    expect(link).toHaveFocus();
  });

  it("stays a plain picture where the profile is not allowed", () => {
    render(
      <ProfilePictureLink href={null} name="Elif Kaya">
        {picture}
      </ProfilePictureLink>,
    );

    expect(screen.getByTestId("picture")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("the picture links per screen", () => {
  beforeEach(() => {
    menteeHref.mockReset();
    staffHref.mockReset();
  });

  it("opens a mentor's page on a mentee's screen", () => {
    render(
      <MentorPictureLink userId="mentor-1" name="Ece Demir">
        {picture}
      </MentorPictureLink>,
    );

    expect(
      screen.getByRole("link", { name: "Ece Demir profilini aç" }),
    ).toHaveAttribute("href", "/mentors/mentor-1");
  });

  it("asks the mentor's rules for a mentee's picture", () => {
    menteeHref.mockReturnValue("/people/mentee-1");
    render(
      <MenteePictureLink
        userId="mentee-1"
        organizationId="org-1"
        name="Elif Kaya"
      >
        {picture}
      </MenteePictureLink>,
    );

    expect(menteeHref).toHaveBeenCalledWith({
      userId: "mentee-1",
      organizationId: "org-1",
    });
    expect(
      screen.getByRole("link", { name: "Elif Kaya profilini aç" }),
    ).toHaveAttribute("href", "/people/mentee-1");
  });

  it("opens the staff profile page on an admin or coordinator screen", () => {
    staffHref.mockReturnValue("/coordinator/people/mentee-1");
    render(
      <StaffPictureLink userId="mentee-1" name="Elif Kaya">
        {picture}
      </StaffPictureLink>,
    );

    expect(
      screen.getByRole("link", { name: "Elif Kaya profilini aç" }),
    ).toHaveAttribute("href", "/coordinator/people/mentee-1");
  });

  it("opens nothing for someone without an account id", () => {
    render(
      <>
        <MentorPictureLink userId={null} name="Ece Demir">
          {picture}
        </MentorPictureLink>
        <MenteePictureLink userId={null} organizationId="org-1" name="Elif">
          {picture}
        </MenteePictureLink>
        <StaffPictureLink userId={undefined} name="Elif">
          {picture}
        </StaffPictureLink>
      </>,
    );

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(menteeHref).not.toHaveBeenCalled();
    expect(staffHref).not.toHaveBeenCalled();
  });
});
