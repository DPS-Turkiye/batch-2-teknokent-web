import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MeetingDetailModal } from "@/components/calendar/meeting-detail-modal";
import { MeetLinkDisplay } from "@/components/mentorships/meet-link-display";
import { openMeetingWindow } from "@/lib/meeting-window";
import { menteeMeetingFixture } from "@test/fixtures/mentee-home";
import { InLocale } from "@test/test-utils";

vi.mock(
  "@/hooks/use-recording-consent",
  () => import("@test/mocks/recording-consent"),
);
vi.mock("@/lib/meeting-window", () => ({
  openMeetingWindow: vi.fn(() => true),
}));
vi.mock("@/components/calendar/sync-meeting-actions", () => ({
  SyncMeetingActions: () => null,
}));

const LINK = "https://meet.google.com/abc-defg-hij";

describe("the mentee's Meet links", () => {
  afterEach(() => vi.clearAllMocks());

  it("opens the link of the meeting page beside Menton, also when it was typed without https", async () => {
    render(
      <InLocale locale="tr">
        <MeetLinkDisplay
          meeting={null}
          meetLink="meet.google.com/abc-defg-hij"
        />
      </InLocale>,
    );

    await userEvent.click(screen.getByRole("link"));

    expect(openMeetingWindow).toHaveBeenCalledWith(LINK);
  });

  it("says the link is on its way while the backend makes it, and missing otherwise", () => {
    const { rerender } = render(
      <InLocale locale="tr">
        <MeetLinkDisplay meeting={null} meetLink={null} pending />
      </InLocale>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Meet linki Menton tarafından oluşturuluyor; hazır olunca burada görünür.",
    );

    rerender(
      <InLocale locale="tr">
        <MeetLinkDisplay meeting={null} meetLink={null} />
      </InLocale>,
    );
    expect(screen.getByText("Meet linki henüz koyulmadı")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("tells the mentee in the calendar that the link is being created", () => {
    render(
      <InLocale locale="en">
        <MeetingDetailModal
          meeting={menteeMeetingFixture({
            mentorId: "mentor-1",
            scheduledAt: "2099-09-15T14:00:00Z",
            meetLink: null,
          })}
          onClose={() => undefined}
        />
      </InLocale>,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Menton is creating the Google Meet link; it shows here when it's ready.",
    );
  });

  it("opens the link of the calendar's meeting beside Menton", async () => {
    render(
      <InLocale locale="tr">
        <MeetingDetailModal
          meeting={menteeMeetingFixture({ meetLink: LINK })}
          onClose={() => undefined}
        />
      </InLocale>,
    );

    await userEvent.click(screen.getByRole("link", { name: LINK }));

    expect(openMeetingWindow).toHaveBeenCalledWith(LINK);
  });
});
