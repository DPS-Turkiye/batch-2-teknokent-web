import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MentorRequestPauseReminder } from "@/components/mentors/mentor-request-pause-reminder";
import { MentorRequestPauseSetting } from "@/components/settings/mentor-request-pause-setting";
import { UserRole, type AppSession } from "@/interfaces/session";
import {
  getRequestPause,
  updateRequestPause,
} from "@/lib/client/mentor-profile";
import { appSession } from "@test/fixtures/session";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

let session: AppSession;

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ session }),
}));
vi.mock("@/lib/client/mentor-profile", () => ({
  getRequestPause: vi.fn(),
  updateRequestPause: vi.fn(),
}));

const reminder = { name: "Yeni talepleri duraklattın" };

describe("MentorRequestPauseReminder", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session = appSession({ role: UserRole.Mentor });
    vi.mocked(getRequestPause).mockResolvedValue({ paused: true });
    vi.mocked(updateRequestPause).mockImplementation(async (next) => next);
  });

  it("stays while requests are paused and goes once the mentor resumes them", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<MentorRequestPauseReminder />);

    const notice = await screen.findByRole("region", reminder);
    await user.click(
      within(notice).getByRole("button", { name: "Talepleri yeniden aç" }),
    );

    expect(updateRequestPause).toHaveBeenCalledWith({ paused: false });
    expect(screen.queryByRole("region", reminder)).not.toBeInTheDocument();
    expect(
      await screen.findByText("Yeni talepler yeniden açık."),
    ).toBeInTheDocument();
  });

  it("comes back with the reason when resuming fails", async () => {
    vi.mocked(updateRequestPause).mockRejectedValue(new Error("down"));
    const user = userEvent.setup();
    renderWithQueryClient(<MentorRequestPauseReminder />);

    await user.click(
      await screen.findByRole("button", { name: "Talepleri yeniden aç" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ayar kaydedilemedi. Tekrar dene.",
    );
    expect(screen.getByRole("region", reminder)).toBeInTheDocument();
  });

  it("follows the switch on the same page", async () => {
    vi.mocked(getRequestPause).mockResolvedValue({ paused: false });
    const user = userEvent.setup();
    renderWithQueryClient(
      <>
        <MentorRequestPauseReminder />
        <MentorRequestPauseSetting className="" />
      </>,
    );
    const toggle = await screen.findByRole("switch", {
      name: "Yeni talepleri duraklat",
    });
    expect(screen.queryByRole("region", reminder)).not.toBeInTheDocument();

    await user.click(toggle);

    expect(await screen.findByRole("region", reminder)).toBeInTheDocument();
    expect(getRequestPause).toHaveBeenCalledTimes(1);
  });

  it("asks nothing for someone who is not a mentor", () => {
    session = appSession({ role: UserRole.Mentee });
    renderWithQueryClient(<MentorRequestPauseReminder />);

    expect(getRequestPause).not.toHaveBeenCalled();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("reads in English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <MentorRequestPauseReminder />
      </InLocale>,
    );

    expect(
      await screen.findByRole("region", { name: "You paused new requests" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Resume requests" }),
    ).toBeInTheDocument();
  });
});
