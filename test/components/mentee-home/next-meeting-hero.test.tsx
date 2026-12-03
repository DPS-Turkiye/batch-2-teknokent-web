import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { NextMeetingHero } from "@/components/mentee-home/next-meeting-hero";
import { menteeMeetingFixture } from "@test/fixtures/mentee-home";
import { InLocale } from "@test/test-utils";

vi.mock("@/components/reschedule-meeting-button", () => ({
  RescheduleMeetingButton: () => <button type="button">Yeni saat öner</button>,
}));

const meeting = menteeMeetingFixture({
  id: "m-1",
  mentorName: "Nihan Öztürk",
  agenda: "Ürün konumlandırma kararları",
  meetLink: "https://meet.google.com/abc-defg-hij",
});

describe("NextMeetingHero", () => {
  it("shows the next meeting with its mentor and ways to act on it", () => {
    render(<NextMeetingHero meeting={meeting} loading={false} />);

    expect(
      screen.getByRole("heading", { name: "Ürün konumlandırma kararları" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Nihan Öztürk")).toBeInTheDocument();
    expect(screen.getByText(/45 dk · Online/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Görüşmeye katıl" }),
    ).toHaveAttribute("href", expect.stringContaining("m-1"));
    expect(screen.getByRole("link", { name: "Mentora mesaj" })).toHaveAttribute(
      "href",
      "/messages",
    );
  });

  it("opens the mentor's page from their picture, and nothing without a mentor", () => {
    const { rerender } = render(
      <NextMeetingHero
        meeting={{ ...meeting, mentorId: "mentor-1" }}
        loading={false}
      />,
    );
    expect(
      screen.getByRole("link", { name: "Nihan Öztürk profilini aç" }),
    ).toHaveAttribute("href", "/mentors/mentor-1");

    rerender(<NextMeetingHero meeting={meeting} loading={false} />);
    expect(
      screen.queryByRole("link", { name: /profilini aç/ }),
    ).not.toBeInTheDocument();
  });

  it("reads in English", () => {
    render(
      <InLocale locale="en">
        <NextMeetingHero meeting={meeting} loading={false} />
      </InLocale>,
    );

    expect(screen.getByText(/45 min · Online/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Join meeting" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Message mentor" }),
    ).toBeInTheDocument();
  });

  it("offers to plan a meeting when none is scheduled", () => {
    render(<NextMeetingHero meeting={null} loading={false} />);

    expect(
      screen.getByRole("heading", { name: "Planlanmış görüşmen yok" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Toplantı planla" }),
    ).toHaveAttribute("href", "/calendar");
  });

  it("does not offer planning while meetings are still loading", () => {
    render(<NextMeetingHero meeting={null} loading />);

    expect(
      screen.getByRole("heading", { name: "Görüşmeler yükleniyor…" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Toplantı planla" }),
    ).not.toBeInTheDocument();
  });
});
