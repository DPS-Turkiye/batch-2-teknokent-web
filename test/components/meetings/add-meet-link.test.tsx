import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AddMeetLink } from "@/components/meetings/add-meet-link";
import { useMeetings } from "@/hooks/use-meetings";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import { getMeetings, updateMeeting } from "@/lib/client/meetings";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({
  getMeetings: vi.fn(),
  updateMeeting: vi.fn(),
}));

const LINK = "https://meet.google.com/abc-defg-hij";

/** Every meeting of the list with its link, as the screens show it. */
function MeetingList() {
  return (useMeetings().data ?? []).map((meeting) => (
    <div key={meeting.id}>
      {meeting.meetLink ?? <AddMeetLink meeting={meeting} />}
    </div>
  ));
}

function meetingIn(minutes: number): MeetingItem {
  return {
    id: "meeting-1",
    organizationId: "org-1",
    scheduledAt: new Date(Date.now() + minutes * 60_000).toISOString(),
    durationMinutes: 45,
    status: MeetingStatus.Scheduled,
    inPerson: false,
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

  it("clears the reason once the link is corrected", async () => {
    const user = userEvent.setup();
    vi.mocked(updateMeeting).mockRejectedValue(new Error("Desteklenmiyor."));
    renderWithQueryClient(<AddMeetLink meeting={meetingIn(-5)} />);
    const field = screen.getByLabelText(/Link hâlâ yok mu/);
    await user.type(field, "https://zoom.us/j/1{Enter}");
    await screen.findByRole("alert");

    await user.type(field, "2");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not carry a typed link over to the next meeting", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithQueryClient(
      <AddMeetLink meeting={meetingIn(-5)} />,
    );
    await user.type(screen.getByLabelText(/Link hâlâ yok mu/), LINK);

    rerender(<AddMeetLink meeting={{ ...meetingIn(10), id: "meeting-2" }} />);

    expect(screen.getByLabelText(/Link hâlâ yok mu/)).toHaveValue("");
  });

  it("shows the new link on the session's other meetings too", async () => {
    const user = userEvent.setup();
    const [first, second] = [meetingIn(10), { ...meetingIn(10), id: "m-2" }];
    vi.mocked(getMeetings)
      .mockResolvedValueOnce([first, second])
      .mockResolvedValue([
        { ...first, meetLink: LINK },
        { ...second, meetLink: LINK },
      ]);
    vi.mocked(updateMeeting).mockResolvedValue({ ...first, meetLink: LINK });
    renderWithQueryClient(<MeetingList />);

    const fields = await screen.findAllByLabelText(/Link hâlâ yok mu/);
    await user.type(fields[0]!, `${LINK}{Enter}`);

    expect(await screen.findAllByText(LINK)).toHaveLength(2);
  });

  it("shows the link someone else added first instead of the field", async () => {
    const user = userEvent.setup();
    vi.mocked(getMeetings)
      .mockResolvedValueOnce([meetingIn(-5)])
      .mockResolvedValue([{ ...meetingIn(-5), meetLink: LINK }]);
    vi.mocked(updateMeeting).mockRejectedValue(new Error("Link zaten var."));
    renderWithQueryClient(<MeetingList />);

    await user.type(
      await screen.findByLabelText(/Link hâlâ yok mu/),
      "https://meet.google.com/xyz-xyzw-xyz{Enter}",
    );

    expect(await screen.findByText(LINK)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
