import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ActiveMentorships } from "@/components/mentee-home/active-mentorships";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import {
  menteeMeetingFixture,
  menteeRequestFixture,
} from "@test/fixtures/mentee-home";

function request(id: string, mentorName: string) {
  return menteeRequestFixture({
    id,
    mentorName,
    supportArea: "Yatırım turu hazırlığı",
    status: MentorshipRequestStatus.Accepted,
  });
}

const nextMeeting = menteeMeetingFixture({
  scheduledAt: "2026-08-30T10:00:00.000Z",
});

describe("ActiveMentorships", () => {
  it("shows open actions first, else the next meeting, with a link to each mentorship", () => {
    render(
      <ActiveMentorships
        requests={[
          request("r-1", "Selin Kaya"),
          request("r-2", "Nihan Öztürk"),
          request("r-3", "Kerem Yıldırım"),
        ]}
        openActionCountByRequest={{ "r-1": 1 }}
        nextMeetingByRequest={{ "r-2": nextMeeting }}
        loading={false}
      />,
    );

    expect(screen.getByText("1 açık aksiyon")).toBeInTheDocument();
    expect(
      screen.getByText("Sonraki görüşme · 30 Ağustos"),
    ).toBeInTheDocument();
    expect(screen.getByText("Planlı görüşme yok")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Görüşmeyi aç: Nihan Öztürk" }),
    ).toHaveAttribute("href", `/meetings/research?id=${nextMeeting.id}`);
    expect(
      screen.getByRole("link", {
        name: "Talebi gör: Selin Kaya",
      }),
    ).toHaveAttribute("href", "/mentor-request/status?id=r-1");
    expect(screen.getByText("Görüşmeyi aç")).toBeInTheDocument();
    expect(screen.getAllByText("Talebi gör")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Tümü (3)" })).toHaveAttribute(
      "href",
      "/mentorships?tab=active",
    );
    expect(screen.queryByText(/Mentorluğa git/)).not.toBeInTheDocument();
  });

  it("opens each mentor's page from their picture", () => {
    render(
      <ActiveMentorships
        requests={[request("r-1", "Selin Kaya")]}
        openActionCountByRequest={{}}
        nextMeetingByRequest={{}}
        loading={false}
      />,
    );

    expect(
      screen.getByRole("link", { name: "Selin Kaya profilini aç" }),
    ).toHaveAttribute("href", "/mentors/mentor-1");
  });

  it("says it is loading, then shows the empty state", () => {
    const props = {
      requests: [],
      openActionCountByRequest: {},
      nextMeetingByRequest: {},
    };
    const { rerender } = render(<ActiveMentorships {...props} loading />);
    expect(screen.getByText("Yükleniyor…")).toBeInTheDocument();
    expect(
      screen.queryByText("Henüz aktif mentorluk yok."),
    ).not.toBeInTheDocument();

    rerender(<ActiveMentorships {...props} loading={false} />);
    expect(screen.getByText("Henüz aktif mentorluk yok.")).toBeInTheDocument();
  });
});
