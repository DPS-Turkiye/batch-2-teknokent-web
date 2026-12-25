import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CancelMeetingConfirm } from "@/components/mentor-dashboard/cancel-meeting-confirm";
import {
  MeetingCancelCategory,
  MeetingStatus,
  type MeetingItem,
} from "@/interfaces/meeting";
import { cancelMeeting, getMeetingRemoval } from "@/lib/client/meetings";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({
  cancelMeeting: vi.fn(),
  getMeetingRemoval: vi.fn(),
}));

function confirm() {
  const onBack = vi.fn();
  const onCancelled = vi.fn();
  renderWithQueryClient(
    <CancelMeetingConfirm
      meetingId="meeting-1"
      onBack={onBack}
      onCancelled={onCancelled}
    />,
  );
  return { onBack, onCancelled };
}

describe("CancelMeetingConfirm", () => {
  beforeEach(() => {
    vi.mocked(getMeetingRemoval).mockReset();
    vi.mocked(cancelMeeting).mockReset();
  });

  it("says how many copies the cancel takes off which calendars, and that the record stays", async () => {
    vi.mocked(getMeetingRemoval).mockResolvedValue({
      meetingCount: 3,
      teamCount: 2,
      mentorCount: 2,
    });
    confirm();

    const count = await screen.findByText(
      /3 kopya iptal edilecek: 2 takımın ve 2 mentorun takviminden çıkacak\. Görüşme kayıtlarda kalır/,
    );
    expect(count).toHaveTextContent(
      "hiç kullanılmayan mentorluk talepleri de kapanır.",
    );
    expect(count.closest("[aria-live]")).not.toBeNull();
    expect(getMeetingRemoval).toHaveBeenCalledWith("meeting-1");
  });

  it("names a single meeting plainly", async () => {
    vi.mocked(getMeetingRemoval).mockResolvedValue({
      meetingCount: 1,
      teamCount: 1,
      mentorCount: 1,
    });
    confirm();

    expect(
      await screen.findByText(/^Bu görüşme iptal edilecek\./),
    ).toBeInTheDocument();
  });

  it("cancels once the count is known", async () => {
    vi.mocked(getMeetingRemoval).mockResolvedValue({
      meetingCount: 1,
      teamCount: 1,
      mentorCount: 1,
    });
    vi.mocked(cancelMeeting).mockResolvedValue({
      id: "meeting-1",
      organizationId: "org-1",
      scheduledAt: "2026-12-09T10:00:00Z",
      durationMinutes: 45,
      status: MeetingStatus.Cancelled,
    } satisfies MeetingItem);
    const user = userEvent.setup();
    const { onCancelled } = confirm();

    await screen.findByText(/^Bu görüşme iptal edilecek\./);
    await user.click(screen.getByRole("radio", { name: "Takvim çakışması" }));
    await user.click(
      screen.getByRole("button", { name: "Görüşmeyi iptal et" }),
    );

    expect(cancelMeeting).toHaveBeenCalledWith("meeting-1", {
      category: MeetingCancelCategory.ScheduleConflict,
    });
    expect(onCancelled).toHaveBeenCalledTimes(1);
  });

  it("cancels nothing while the count cannot be checked", async () => {
    vi.mocked(getMeetingRemoval).mockRejectedValue(new Error(""));
    const user = userEvent.setup();
    confirm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "İptal edilecek görüşmeler kontrol edilemedi.",
    );
    await user.click(screen.getByRole("radio", { name: "Takvim çakışması" }));

    expect(
      screen.getByRole("button", { name: "Görüşmeyi iptal et" }),
    ).toBeDisabled();
    expect(cancelMeeting).not.toHaveBeenCalled();
  });

  it("goes back without cancelling", async () => {
    vi.mocked(getMeetingRemoval).mockResolvedValue({
      meetingCount: 1,
      teamCount: 1,
      mentorCount: 1,
    });
    const user = userEvent.setup();
    const { onBack } = confirm();

    await user.click(screen.getByRole("button", { name: "Vazgeç" }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(cancelMeeting).not.toHaveBeenCalled();
  });
});
