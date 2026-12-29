import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AddMeetLink } from "@/components/meetings/add-meet-link";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import { updateMeeting } from "@/lib/client/meetings";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({ updateMeeting: vi.fn() }));

function meetingIn(minutes: number): MeetingItem {
  return {
    id: "meeting-1",
    organizationId: "org-1",
    scheduledAt: new Date(Date.now() + minutes * 60_000).toISOString(),
    durationMinutes: 45,
    status: MeetingStatus.Scheduled,
  };
}

describe("AddMeetLink", () => {
  beforeEach(() => vi.clearAllMocks());

  it("stays away while Menton still has time to make the link", () => {
    renderWithQueryClient(<AddMeetLink meeting={meetingIn(60)} />);

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("sends the pasted link, trimmed, for a meeting about to start", async () => {
    const user = userEvent.setup();
    vi.mocked(updateMeeting).mockResolvedValue(meetingIn(10));
    renderWithQueryClient(<AddMeetLink meeting={meetingIn(10)} />);
    const save = screen.getByRole("button", { name: "Linki ekle" });
    expect(save).toBeDisabled();

    await user.type(
      screen.getByLabelText(/Link hâlâ yok mu/),
      "  https://meet.google.com/abc-defg-hij ",
    );
    await user.click(save);

    expect(updateMeeting).toHaveBeenCalledWith("meeting-1", {
      meetLink: "https://meet.google.com/abc-defg-hij",
    });
  });

  it("shows the backend's reason next to the field when the link is refused", async () => {
    const user = userEvent.setup();
    vi.mocked(updateMeeting).mockRejectedValue(
      new Error("Bu bağlantı başka bir görüşmeye ait."),
    );
    renderWithQueryClient(<AddMeetLink meeting={meetingIn(-5)} />);
    const field = screen.getByLabelText(/Link hâlâ yok mu/);

    await user.type(field, "https://meet.google.com/abc-defg-hij{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bu bağlantı başka bir görüşmeye ait.",
    );
    expect(field).toHaveAccessibleDescription(
      "Bu bağlantı başka bir görüşmeye ait.",
    );
  });
});
