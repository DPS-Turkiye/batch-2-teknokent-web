import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MentorRequestPauseSetting } from "@/components/settings/mentor-request-pause-setting";
import { MENTOR_REQUEST_PAUSE_QUERY_KEY } from "@/hooks/use-mentor-request-pause";
import { UserRole, type AppSession } from "@/interfaces/session";
import {
  getRequestPause,
  updateRequestPause,
} from "@/lib/client/mentor-profile";
import { appSession } from "@test/fixtures/session";
import { renderWithQueryClient } from "@test/test-utils";

let session: AppSession;

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ session }),
}));
vi.mock("@/lib/client/mentor-profile", () => ({
  getRequestPause: vi.fn(),
  updateRequestPause: vi.fn(),
}));

const pauseSwitch = { name: "Yeni talepleri duraklat" };

describe("MentorRequestPauseSetting", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session = appSession({ role: UserRole.Mentor });
    vi.mocked(getRequestPause).mockResolvedValue({ paused: false });
    vi.mocked(updateRequestPause).mockImplementation(async (next) => next);
  });

  it("turns new requests off and back on under its own heading", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<MentorRequestPauseSetting className="" />);

    const toggle = await screen.findByRole("switch", pauseSwitch);
    expect(
      screen.getByRole("heading", { name: "Yeni mentorluk talepleri" }),
    ).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-checked", "false");

    await user.click(toggle);
    expect(updateRequestPause).toHaveBeenLastCalledWith({ paused: true });
    expect(toggle).toHaveAttribute("aria-checked", "true");

    await user.click(toggle);
    expect(updateRequestPause).toHaveBeenLastCalledWith({ paused: false });
    expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  it("sends one save for a double click", async () => {
    let finish = () => {};
    vi.mocked(updateRequestPause).mockImplementation(
      (next) =>
        new Promise((resolve) => {
          finish = () => resolve(next);
        }),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<MentorRequestPauseSetting className="" />);

    const toggle = await screen.findByRole("switch", pauseSwitch);
    await user.dblClick(toggle);
    act(() => finish());

    expect(updateRequestPause).toHaveBeenCalledExactlyOnceWith({
      paused: true,
    });
    expect(toggle).toHaveAttribute("aria-checked", "true");
  });

  it("shows nothing of a mentor's setting to whoever signs in next", () => {
    session = appSession({ role: UserRole.Mentee });
    const { queryClient, rerender } = renderWithQueryClient(
      <MentorRequestPauseSetting className="" />,
    );
    queryClient.setQueryData(MENTOR_REQUEST_PAUSE_QUERY_KEY, { paused: true });
    rerender(<MentorRequestPauseSetting className="" />);

    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("puts the switch back and says so when the save fails", async () => {
    vi.mocked(updateRequestPause).mockRejectedValue(new Error("down"));
    const user = userEvent.setup();
    renderWithQueryClient(<MentorRequestPauseSetting className="" />);

    const toggle = await screen.findByRole("switch", pauseSwitch);
    await user.click(toggle);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ayar kaydedilemedi. Tekrar dene.",
    );
    expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  it("says when the setting cannot be loaded", async () => {
    vi.mocked(getRequestPause).mockRejectedValue(new Error("down"));
    renderWithQueryClient(<MentorRequestPauseSetting className="" />);

    expect(await screen.findByText("Bu ayar yüklenemedi.")).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("stays hidden while the backend has no such setting", async () => {
    vi.mocked(getRequestPause).mockResolvedValue(null);
    renderWithQueryClient(<MentorRequestPauseSetting className="" />);

    await waitFor(() => expect(getRequestPause).toHaveBeenCalled());
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it.each([UserRole.Mentee, UserRole.Coordinator, UserRole.Admin])(
    "is not offered to a %s",
    (role) => {
      session = appSession({ role });
      renderWithQueryClient(<MentorRequestPauseSetting className="" />);

      expect(getRequestPause).not.toHaveBeenCalled();
      expect(screen.queryByRole("region")).not.toBeInTheDocument();
    },
  );
});
