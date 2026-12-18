import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MeetingsFullBadge } from "@/components/coordinator/meetings-full-badge";
import { MentorMeetingsFullBadge } from "@/components/mentors/mentor-meetings-full-badge";
import { MeetingCapPeriod } from "@/interfaces/mentor";
import { InLocale } from "@test/test-utils";

describe("MentorMeetingsFullBadge", () => {
  it("tells a startup the week is full and the first day the mentor can meet", () => {
    render(
      <InLocale locale="tr">
        <MentorMeetingsFullBadge
          full={{ period: MeetingCapPeriod.Week, firstOpen: "2026-12-21" }}
        />
      </InLocale>,
    );

    expect(
      screen.getByText("Bu hafta dolu · ilk uygun: 21 Ara"),
    ).toBeInTheDocument();
  });

  it("says only that the month is full when no day is in sight", () => {
    render(
      <InLocale locale="tr">
        <MentorMeetingsFullBadge
          full={{ period: MeetingCapPeriod.Month, firstOpen: null }}
        />
      </InLocale>,
    );

    expect(screen.getByText("Bu ay dolu")).toBeInTheDocument();
  });

  it("reads in English, and shows nothing for a mentor with room", () => {
    const { container } = render(
      <InLocale locale="en">
        <MentorMeetingsFullBadge
          full={{ period: MeetingCapPeriod.Week, firstOpen: "2026-12-21" }}
        />
        <MentorMeetingsFullBadge full={null} />
      </InLocale>,
    );

    expect(container).toHaveTextContent(
      /^Full this week · first opening: Dec 21$/,
    );
  });
});

describe("MeetingsFullBadge", () => {
  it("warns a coordinator which period is full, and nothing otherwise", () => {
    const { container } = render(
      <InLocale locale="tr">
        <MeetingsFullBadge period={MeetingCapPeriod.Month} />
        <MeetingsFullBadge period={null} />
        <MeetingsFullBadge period={undefined} />
      </InLocale>,
    );

    expect(container).toHaveTextContent(/^Bu ay dolu$/);
  });
});
