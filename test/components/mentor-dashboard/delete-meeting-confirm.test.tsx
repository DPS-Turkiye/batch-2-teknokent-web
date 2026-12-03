import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DeleteMeetingConfirm } from "@/components/mentor-dashboard/delete-meeting-confirm";
import { getMeetingRemoval } from "@/lib/client/meetings";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({ getMeetingRemoval: vi.fn() }));

function confirm(isBusy = false) {
  const onCancel = vi.fn();
  const onConfirm = vi.fn();
  renderWithQueryClient(
    <DeleteMeetingConfirm
      meetingId="meeting-1"
      isBusy={isBusy}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />,
  );
  return { onCancel, onConfirm };
}

describe("DeleteMeetingConfirm", () => {
  beforeEach(() => {
    vi.mocked(getMeetingRemoval).mockReset();
  });

  it("says how many copies go and from how many calendars before deleting", async () => {
    vi.mocked(getMeetingRemoval).mockResolvedValue({
      meetingCount: 3,
      teamCount: 2,
      mentorCount: 2,
    });
    const user = userEvent.setup();
    const { onConfirm } = confirm();

    expect(
      await screen.findByText(
        /3 kopya silinecek: 2 takımın ve 2 mentorun takviminden çıkacak\./,
      ),
    ).toBeInTheDocument();
    expect(getMeetingRemoval).toHaveBeenCalledWith("meeting-1");
    await user.click(screen.getByRole("button", { name: "Evet, sil" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("opens on its cancel button and announces the count when it arrives", async () => {
    vi.mocked(getMeetingRemoval).mockResolvedValue({
      meetingCount: 2,
      teamCount: 1,
      mentorCount: 2,
    });
    confirm();

    expect(screen.getByRole("button", { name: "Vazgeç" })).toHaveFocus();
    const count = await screen.findByText(/2 kopya silinecek/);
    expect(count.closest("[aria-live]")).not.toBeNull();
    expect(
      screen.getByRole("button", { name: "Evet, sil" }).closest("[aria-live]"),
    ).toBeNull();
  });

  it("names a single meeting plainly", async () => {
    vi.mocked(getMeetingRemoval).mockResolvedValue({
      meetingCount: 1,
      teamCount: 1,
      mentorCount: 1,
    });
    confirm();

    expect(
      await screen.findByText(/^Bu görüşme silinecek\./),
    ).toBeInTheDocument();
  });

  it("deletes nothing when the count cannot be checked, and can be left", async () => {
    vi.mocked(getMeetingRemoval).mockRejectedValue(
      new Error("Bunu yalnızca görüşmenin mentoru yapabilir."),
    );
    const user = userEvent.setup();
    const { onCancel, onConfirm } = confirm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bunu yalnızca görüşmenin mentoru yapabilir.",
    );
    expect(screen.getByRole("button", { name: "Evet, sil" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Vazgeç" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("cannot be confirmed twice while the delete is running", async () => {
    vi.mocked(getMeetingRemoval).mockResolvedValue({
      meetingCount: 2,
      teamCount: 2,
      mentorCount: 1,
    });
    confirm(true);

    await screen.findByText(/2 kopya silinecek/);
    expect(screen.getByRole("button", { name: "Evet, sil" })).toBeDisabled();
  });
});
