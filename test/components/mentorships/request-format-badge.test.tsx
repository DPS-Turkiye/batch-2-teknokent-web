import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RequestFormatBadge } from "@/components/mentorships/request-format-badge";
import { MentorshipFormat } from "@/types/mentor-request";
import { renderWithQueryClient } from "@test/test-utils";

describe("RequestFormatBadge", () => {
  it("labels a single-meeting request without the hint by default", () => {
    renderWithQueryClient(
      <RequestFormatBadge
        request={{ mentorshipFormat: MentorshipFormat.SingleMeeting }}
      />,
    );

    expect(screen.getByText("Tek görüşme")).toBeInTheDocument();
    expect(
      screen.queryByText(/uzun dönemli mentorluk başlatmaz/),
    ).not.toBeInTheDocument();
  });

  it("says accepting does not start a long-term mentorship when asked for the hint", () => {
    renderWithQueryClient(
      <RequestFormatBadge
        request={{ mentorshipFormat: MentorshipFormat.SingleMeeting }}
        withHint
      />,
    );

    expect(
      screen.getByText(
        "Bu talep tek bir görüşme içindir. Kabul etmek uzun dönemli mentorluk başlatmaz; düzenli mentorluğu Mentorluklarım › Düzenli sekmesinden sen başlatırsın.",
      ),
    ).toBeInTheDocument();
  });

  it("names another format as the backend sent it", () => {
    renderWithQueryClient(
      <RequestFormatBadge
        request={{ mentorshipFormat: MentorshipFormat.Regular }}
      />,
    );

    expect(screen.getByText("Düzenli mentorluk")).toBeInTheDocument();
  });
});
