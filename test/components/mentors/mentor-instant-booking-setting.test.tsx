import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MentorInstantBookingSetting } from "@/components/mentors/mentor-instant-booking-setting";
import { UserRole, type AppSession } from "@/interfaces/session";
import {
  getInstantBooking,
  updateInstantBooking,
} from "@/lib/client/mentor-profile";
import { appSession } from "@test/fixtures/session";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

let session: AppSession;

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ session }),
}));
vi.mock("@/lib/client/mentor-profile", () => ({
  getInstantBooking: vi.fn(),
  updateInstantBooking: vi.fn(),
}));

const bookingSwitch = {
  name: "Girişimler açık saatlerimi doğrudan ayırabilsin",
};

describe("MentorInstantBookingSetting", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session = appSession({ role: UserRole.Mentor });
    vi.mocked(getInstantBooking).mockResolvedValue({ enabled: false });
    vi.mocked(updateInstantBooking).mockImplementation(async (next) => next);
  });

  it("is off until the mentor turns it on, then saves it", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<MentorInstantBookingSetting />);

    const toggle = await screen.findByRole("switch", bookingSwitch);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(
      screen.getByRole("heading", { name: "Doğrudan rezervasyon" }),
    ).toBeInTheDocument();

    await user.click(toggle);

    expect(updateInstantBooking).toHaveBeenCalledWith({ enabled: true });
    expect(toggle).toHaveAttribute("aria-checked", "true");
  });

  it("puts the switch back and says so when the save fails", async () => {
    const user = userEvent.setup();
    vi.mocked(updateInstantBooking).mockRejectedValue(new Error("down"));
    renderWithQueryClient(<MentorInstantBookingSetting />);

    await user.click(await screen.findByRole("switch", bookingSwitch));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ayar kaydedilemedi",
    );
    expect(screen.getByRole("switch", bookingSwitch)).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("says when the setting cannot be loaded", async () => {
    vi.mocked(getInstantBooking).mockRejectedValue(new Error("down"));
    renderWithQueryClient(<MentorInstantBookingSetting />);

    expect(await screen.findByText("Bu ayar yüklenemedi.")).toBeInTheDocument();
  });

  it("shows nothing to someone who is not a mentor, or a mentor without a profile", async () => {
    session = appSession({ role: UserRole.Mentee });
    const { unmount } = renderWithQueryClient(<MentorInstantBookingSetting />);
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(getInstantBooking).not.toHaveBeenCalled();
    unmount();

    session = appSession({ role: UserRole.Mentor });
    vi.mocked(getInstantBooking).mockResolvedValue(null);
    renderWithQueryClient(<MentorInstantBookingSetting />);
    await vi.waitFor(() => expect(getInstantBooking).toHaveBeenCalled());
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("reads in English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <MentorInstantBookingSetting />
      </InLocale>,
    );

    expect(
      await screen.findByRole("switch", {
        name: "Let startups book my open times directly",
      }),
    ).toBeInTheDocument();
  });
});
