import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CancelMeetingForm } from "@/components/meetings/cancel-meeting-form";
import {
  MeetingCancelCategory,
  MeetingStatus,
  type MeetingItem,
} from "@/interfaces/meeting";
import { cancelMeeting } from "@/lib/client/meetings";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({ cancelMeeting: vi.fn() }));

const cancelled: MeetingItem = {
  id: "meeting-1",
  organizationId: "org-1",
  scheduledAt: "2026-12-09T10:00:00Z",
  durationMinutes: 45,
  status: MeetingStatus.Cancelled,
};

function renderForm() {
  const onBack = vi.fn();
  const onCancelled = vi.fn();
  renderWithQueryClient(
    <CancelMeetingForm
      meetingId="meeting-1"
      summary={<p>Bu görüşme iptal edilecek.</p>}
      onBack={onBack}
      onCancelled={onCancelled}
    />,
  );
  return { onBack, onCancelled };
}

describe("CancelMeetingForm", () => {
  beforeEach(() => {
    vi.mocked(cancelMeeting).mockReset();
  });

  it("opens on the first reason and lists all five", () => {
    renderForm();

    const reasons = screen.getAllByRole("radio");
    expect(reasons).toHaveLength(5);
    expect(
      screen.getByRole("radio", { name: "Takvim çakışması" }),
    ).toHaveFocus();
    expect(screen.getByRole("radio", { name: "Diğer" })).toBeInTheDocument();
    expect(screen.getByText("Bu görüşme iptal edilecek.")).toBeInTheDocument();
  });

  it("cannot be confirmed before a reason is chosen", () => {
    renderForm();

    expect(
      screen.getByRole("button", { name: "Görüşmeyi iptal et" }),
    ).toBeDisabled();
  });

  it("cancels with the chosen reason and note", async () => {
    vi.mocked(cancelMeeting).mockResolvedValue(cancelled);
    const user = userEvent.setup();
    const { onCancelled } = renderForm();

    await user.click(screen.getByRole("radio", { name: "Hastalık" }));
    await user.type(
      screen.getByRole("textbox", { name: "Açıklama (isteğe bağlı)" }),
      "Ateşim var",
    );
    expect(screen.getByText("10/500")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Görüşmeyi iptal et" }),
    );

    expect(cancelMeeting).toHaveBeenCalledWith("meeting-1", {
      category: MeetingCancelCategory.Illness,
      note: "Ateşim var",
    });
    expect(onCancelled).toHaveBeenCalledWith(cancelled);
  });

  it("shows why the cancel failed and stays open", async () => {
    vi.mocked(cancelMeeting).mockRejectedValue(
      new Error("Başlamış bir görüşme iptal edilemez."),
    );
    const user = userEvent.setup();
    const { onCancelled } = renderForm();

    await user.click(screen.getByRole("radio", { name: "Acil durum" }));
    await user.click(
      screen.getByRole("button", { name: "Görüşmeyi iptal et" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Başlamış bir görüşme iptal edilemez.",
    );
    expect(onCancelled).not.toHaveBeenCalled();
  });

  it("goes back without cancelling", async () => {
    const user = userEvent.setup();
    const { onBack } = renderForm();

    await user.click(screen.getByRole("button", { name: "Vazgeç" }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(cancelMeeting).not.toHaveBeenCalled();
  });
});
