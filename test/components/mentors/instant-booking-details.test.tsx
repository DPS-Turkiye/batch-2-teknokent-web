import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InstantBookingDetails } from "@/components/mentors/instant-booking-details";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import { InLocale } from "@test/test-utils";

const meeting: MeetingItem = {
  id: "meeting-1",
  organizationId: "org-1",
  mentorId: "mentor-1",
  scheduledAt: "2026-12-18T07:00:00Z",
  durationMinutes: 45,
  agenda: "Ürün ve ürün yönetimi",
  status: MeetingStatus.Scheduled,
};

describe("InstantBookingDetails", () => {
  it("marks a booked meeting and shows the startup's note to the mentor", () => {
    render(
      <InLocale locale="tr">
        <InstantBookingDetails
          meeting={{
            ...meeting,
            instantBooking: true,
            bookingNote: "Sunum taslağımıza bakar mısınız?",
          }}
        />
      </InLocale>,
    );

    expect(screen.getByText("Doğrudan rezervasyon")).toBeInTheDocument();
    expect(screen.getByText("Girişimin notu")).toBeInTheDocument();
    expect(
      screen.getByText("Sunum taslağımıza bakar mısınız?"),
    ).toBeInTheDocument();
  });

  it("adds nothing to any other meeting", () => {
    const { container } = render(
      <InLocale locale="tr">
        <InstantBookingDetails meeting={meeting} />
      </InLocale>,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
