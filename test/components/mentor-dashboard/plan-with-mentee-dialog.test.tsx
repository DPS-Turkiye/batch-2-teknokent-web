import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlanWithMenteeDialog } from "@/components/mentor-dashboard/plan-with-mentee-dialog";
import { postMeetingBatch, postMeetingPreview } from "@/lib/client/meetings";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({
    session: { userId: "mentor-1", fullName: "Nihan Öztürk" },
  }),
}));
vi.mock("@/hooks/use-mentor-profile", () => ({
  useMentorAvailabilitySettings: () => ({
    data: { defaultMeetingDurationMinutes: 45 },
  }),
}));
vi.mock("@/lib/client/meetings", () => ({
  postMeetingBatch: vi.fn(),
  postMeetingPreview: vi.fn(),
}));

function renderPlan() {
  const onClose = vi.fn();
  renderWithQueryClient(
    <PlanWithMenteeDialog
      request={menteeRequestFixture({
        id: "r1",
        organizationName: "Döngü",
        requesterName: "Gülse Buran",
      })}
      onClose={onClose}
    />,
  );
  return onClose;
}

/** Picks the first free hour, reviews and sends. */
async function plan() {
  const user = userEvent.setup();
  const [hour] = screen.getAllByRole("button", { name: /^\d{2}:\d{2}$/ });
  if (!hour) throw new Error("no hour to pick");
  await user.click(hour);
  await user.click(screen.getByRole("button", { name: "Gönder" }));
  await user.click(await screen.findByRole("button", { name: "Evet, gönder" }));
}

describe("PlanWithMenteeDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(postMeetingPreview).mockResolvedValue({
      teamCount: 1,
      callerBusy: false,
      otherMentors: [],
    });
  });

  it("has the person already chosen, and creates the meeting at once", async () => {
    vi.mocked(postMeetingBatch).mockResolvedValue([]);
    const onClose = renderPlan();

    expect(
      screen.getByRole("heading", { name: "Görüşme planla" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Döngü · Gülse Buran")).toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: /Döngü/ }),
    ).not.toBeInTheDocument();
    await plan();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(postMeetingBatch).toHaveBeenCalledWith(
      expect.objectContaining({
        recipients: [{ mentorshipRequestId: "r1" }],
        durationMinutes: 45,
      }),
    );
  });

  it("stays open with the reason when the meeting could not be created", async () => {
    vi.mocked(postMeetingBatch).mockRejectedValue(new Error("Saat dolu."));
    const onClose = renderPlan();

    await plan();

    expect(await screen.findByText("Saat dolu.")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
