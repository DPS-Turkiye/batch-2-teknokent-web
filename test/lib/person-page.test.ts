import { describe, expect, it } from "vitest";

import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import {
  personPageRedirect,
  personStartupHref,
  requestsFromPerson,
} from "@/lib/person-page";
import { mentorshipRequest } from "@test/fixtures/mentorship-requests";

const mentor = { userId: "mentor-1", role: UserRole.Mentor };
const mentee = {
  userId: "mentee-1",
  role: UserRole.Mentee,
  organizationId: "org-1",
};

describe("personPageRedirect", () => {
  it("sends a mentee's own page to Profilim", () => {
    expect(personPageRedirect(mentee, "mentee-1", null)).toBe(
      "/profile/personal",
    );
  });

  it("sends a mentor's page to the mentor profile", () => {
    expect(
      personPageRedirect(mentee, "mentor 2", { role: UserRole.Mentor }),
    ).toBe("/mentors/mentor%202");
  });

  it("keeps everyone else on the page", () => {
    expect(
      personPageRedirect(mentor, "mentee-1", { role: UserRole.Mentee }),
    ).toBeNull();
    expect(personPageRedirect(null, "mentee-1", null)).toBeNull();
  });
});

describe("personStartupHref", () => {
  const person = { organizationId: "org-1", personalOrganization: false };

  it("opens the mentor's view of the startup", () => {
    expect(personStartupHref(mentor, person)).toBe("/organizations/org-1");
  });

  it("opens the team's own page for a teammate", () => {
    expect(personStartupHref(mentee, person)).toBe("/startup");
  });

  it("opens nothing for another startup, a personal team or no viewer", () => {
    expect(
      personStartupHref({ ...mentee, organizationId: "other" }, person),
    ).toBeNull();
    expect(
      personStartupHref(mentor, { ...person, personalOrganization: true }),
    ).toBeNull();
    expect(
      personStartupHref(mentor, { ...person, organizationId: null }),
    ).toBeNull();
    expect(personStartupHref(null, person)).toBeNull();
  });
});

describe("requestsFromPerson", () => {
  it("keeps only the person's requests, newest first, each with its page", () => {
    const rows = requestsFromPerson(
      [
        mentorshipRequest({
          id: "old",
          requesterId: "mentee-1",
          createdAt: "2026-10-01T09:00:00Z",
        }),
        mentorshipRequest({ id: "teammate", requesterId: "mentee-2" }),
        mentorshipRequest({
          id: "new",
          requesterId: "mentee-1",
          status: MentorshipRequestStatus.Accepted,
          createdAt: "2026-11-20T09:00:00Z",
        }),
      ],
      "mentee-1",
    );

    expect(rows).toEqual([
      {
        id: "new",
        supportArea: "Yazılım",
        status: MentorshipRequestStatus.Accepted,
        createdAt: "2026-11-20T09:00:00Z",
        href: "/mentorships/requests/new",
      },
      expect.objectContaining({ id: "old" }),
    ]);
  });
});
