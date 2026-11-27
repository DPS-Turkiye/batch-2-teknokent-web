import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PersonProfileView } from "@/components/profile/person-profile-view";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import type { PersonPublicProfile } from "@/interfaces/person-public-profile";
import { UserRole } from "@/interfaces/session";

const person: PersonPublicProfile = {
  id: "user-2",
  fullName: "Sudenaz Yılmaz",
  role: UserRole.Mentee,
  jobTitle: "CTO",
  organizationId: "org-1",
  organizationName: "Team TNT",
  personalOrganization: false,
  bio: "Ürün ve altyapı.",
  linkedinUrl: "https://linkedin.com/in/sude",
  expertise: ["Backend"],
};

describe("PersonProfileView", () => {
  it("shows the public profile without anything editable or any contact details", () => {
    render(
      <PersonProfileView
        person={person}
        startupHref="/organizations/org-1"
        requests={null}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Sudenaz Yılmaz" }),
    ).toBeInTheDocument();
    expect(screen.getByText("CTO · Team TNT")).toBeInTheDocument();
    expect(screen.getByText("Ürün ve altyapı.")).toBeInTheDocument();
    expect(screen.getByText("Backend")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Startup profiline git →" }),
    ).toHaveAttribute("href", "/organizations/org-1");
    expect(screen.getByRole("link", { name: "Profili aç →" })).toHaveAttribute(
      "href",
      "https://linkedin.com/in/sude",
    );
    expect(screen.queryByText(/E-posta/)).not.toBeInTheDocument();
    expect(document.querySelector('a[href^="mailto:"]')).toBeNull();
    expect(
      screen.queryByText("Sana gönderdiği talepler"),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("hides the startup link when the viewer cannot open that startup", () => {
    render(
      <PersonProfileView
        person={{ ...person, bio: null }}
        startupHref={null}
        requests={null}
      />,
    );

    expect(screen.getByText("Team TNT")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Startup profiline git →" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Henüz hakkında bilgisi eklenmedi."),
    ).toBeInTheDocument();
  });

  it("lists the requests this person sent the mentor, each opening its page", () => {
    render(
      <PersonProfileView
        person={person}
        startupHref={null}
        requests={[
          {
            id: "req-1",
            supportArea: "Yazılım",
            topic: "Yazılım",
            status: MentorshipRequestStatus.Accepted,
            createdAt: "2026-11-20T09:00:00Z",
            date: "20 Kas 2026",
            href: "/mentorships/requests/req-1",
          },
        ]}
      />,
    );

    expect(screen.getByText("Sana gönderdiği talepler")).toBeInTheDocument();
    const row = screen.getByRole("link", { name: /Yazılım/ });
    expect(row).toHaveAttribute("href", "/mentorships/requests/req-1");
    expect(row).toHaveTextContent("Kabul Edildi");
    expect(row).toHaveTextContent("20 Kas 2026");
  });

  it("says so when the person has sent the mentor nothing", () => {
    render(
      <PersonProfileView person={person} startupHref={null} requests={[]} />,
    );

    expect(
      screen.getByText("Bu kişi sana henüz talep göndermedi."),
    ).toBeInTheDocument();
  });

  it("says when the mentor's requests could not be loaded", () => {
    render(
      <PersonProfileView
        person={person}
        startupHref={null}
        requests={null}
        requestsFailed
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Talepler yüklenemedi.",
    );
  });
});
