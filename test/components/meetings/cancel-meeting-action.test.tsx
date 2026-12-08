import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CancelMeetingAction } from "@/components/meetings/cancel-meeting-action";
import {
  MeetingCancelCategory,
  MeetingStatus,
  type MeetingItem,
} from "@/interfaces/meeting";
import { cancelMeeting } from "@/lib/client/meetings";
import { freezeDate, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({ cancelMeeting: vi.fn() }));

function meeting(overrides: Partial<MeetingItem> = {}): MeetingItem {
  return {
    id: "meeting-1",
    organizationId: "org-1",
    scheduledAt: "2026-12-09T10:00:00Z",
    durationMinutes: 45,
    status: MeetingStatus.Scheduled,
    ...overrides,
  };
}

describe("CancelMeetingAction", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens the reason form in place, and closes it again", async () => {
    freezeDate("2026-12-07T12:00:00Z");
    const user = userEvent.setup();
    renderWithQueryClient(<CancelMeetingAction meeting={meeting()} />);

    const toggle = screen.getByRole("button", { name: "Görüşmeyi iptal et" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    await user.click(screen.getByRole("button", { name: "Vazgeç" }));

    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
  });

  it("closes once the meeting is cancelled", async () => {
    freezeDate("2026-12-07T12:00:00Z");
    vi.mocked(cancelMeeting).mockResolvedValue(
      meeting({ status: MeetingStatus.Cancelled }),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<CancelMeetingAction meeting={meeting()} />);

    await user.click(
      screen.getByRole("button", { name: "Görüşmeyi iptal et" }),
    );
    await user.click(screen.getByRole("radio", { name: "Artık gerek yok" }));
    const [, confirm] = screen.getAllByRole("button", {
      name: "Görüşmeyi iptal et",
    });
    if (!confirm) throw new Error("The form's confirm button is missing.");
    await user.click(confirm);

    expect(cancelMeeting).toHaveBeenCalledWith("meeting-1", {
      category: MeetingCancelCategory.NoLongerNeeded,
    });
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("offers nothing once the meeting has started", () => {
    freezeDate("2026-12-09T10:00:00Z");
    renderWithQueryClient(<CancelMeetingAction meeting={meeting()} />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
