import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MentorMeetingCapSetting } from "@/components/mentors/mentor-meeting-cap-setting";
import { MeetingCapPeriod } from "@/interfaces/mentor";
import { UserRole, type AppSession } from "@/interfaces/session";
import { getMeetingCap, updateMeetingCap } from "@/lib/client/mentor-profile";
import { appSession } from "@test/fixtures/session";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

let session: AppSession;

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ session }),
}));
vi.mock("@/lib/client/mentor-profile", () => ({
  getMeetingCap: vi.fn(),
  updateMeetingCap: vi.fn(),
}));

const capSwitch = { name: "Görüşmelerimi sınırla" };
const save = { name: "Sınırı kaydet" };

describe("MentorMeetingCapSetting", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    session = appSession({ role: UserRole.Mentor });
    vi.mocked(getMeetingCap).mockResolvedValue({
      limit: null,
      period: null,
      used: 0,
    });
    vi.mocked(updateMeetingCap).mockImplementation(async (next) => ({
      ...next,
      used: 1,
    }));
  });

  it("sets at most three meetings a month, and shows how full this month is", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<MentorMeetingCapSetting />);

    const toggle = await screen.findByRole("switch", capSwitch);
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("button", save)).toBeDisabled();

    await user.click(toggle);
    await user.click(
      screen.getByRole("button", { name: "Görüşme sayısı artır" }),
    );
    await user.click(screen.getByRole("button", { name: "ay" }));
    expect(screen.getByRole("button", { name: "ay" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", save));

    expect(updateMeetingCap).toHaveBeenCalledWith({
      limit: 3,
      period: MeetingCapPeriod.Month,
    });
    expect(await screen.findByText("Bu ay 1/3 görüşme")).toBeInTheDocument();
    expect(screen.getByRole("button", save)).toBeDisabled();
  });

  it("turns a saved cap off", async () => {
    const user = userEvent.setup();
    vi.mocked(getMeetingCap).mockResolvedValue({
      limit: 2,
      period: MeetingCapPeriod.Week,
      used: 2,
    });
    renderWithQueryClient(<MentorMeetingCapSetting />);

    expect(await screen.findByText("Bu hafta 2/2 görüşme")).toBeInTheDocument();
    await user.click(screen.getByRole("switch", capSwitch));
    await user.click(screen.getByRole("button", save));

    expect(updateMeetingCap).toHaveBeenCalledWith({
      limit: null,
      period: null,
    });
  });

  it("will not save a count outside one to fifty, and says so", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<MentorMeetingCapSetting />);

    await user.click(await screen.findByRole("switch", capSwitch));
    const count = screen.getByRole("spinbutton", { name: "Görüşme sayısı" });
    await user.clear(count);
    await user.type(count, "60");

    expect(screen.getByRole("alert")).toHaveTextContent(
      "1 ile 50 arasında bir tam sayı gir.",
    );
    expect(screen.getByRole("button", save)).toBeDisabled();
  });

  it("says when the setting cannot be loaded or saved", async () => {
    const user = userEvent.setup();
    vi.mocked(updateMeetingCap).mockRejectedValue(new Error("down"));
    renderWithQueryClient(<MentorMeetingCapSetting />);

    await user.click(await screen.findByRole("switch", capSwitch));
    await user.click(screen.getByRole("button", save));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Görüşme sınırı kaydedilemedi. Tekrar dene.",
    );

    await user.click(screen.getByRole("button", { name: "ay" }));
    expect(
      screen.queryByText("Görüşme sınırı kaydedilemedi. Tekrar dene."),
    ).not.toBeInTheDocument();
  });

  it("keeps a change made while the save is on its way", async () => {
    const user = userEvent.setup();
    let finish = () => {};
    vi.mocked(updateMeetingCap).mockImplementation(
      (next) =>
        new Promise((resolve) => {
          finish = () => resolve({ ...next, used: 0 });
        }),
    );
    renderWithQueryClient(<MentorMeetingCapSetting />);

    await user.click(await screen.findByRole("switch", capSwitch));
    await user.click(screen.getByRole("button", save));
    await user.click(screen.getByRole("button", { name: "ay" }));
    finish();

    expect(await screen.findByText("Bu hafta 0/2 görüşme")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "ay" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await screen.findByRole("button", save)).toBeEnabled();
  });

  it("says when the setting cannot be read", async () => {
    vi.mocked(getMeetingCap).mockRejectedValue(new Error("down"));
    renderWithQueryClient(<MentorMeetingCapSetting />);

    expect(await screen.findByText("Bu ayar yüklenemedi.")).toBeInTheDocument();
  });

  it("shows nothing to anyone but a mentor", () => {
    session = appSession({ role: UserRole.Mentee });
    renderWithQueryClient(<MentorMeetingCapSetting />);

    expect(
      screen.queryByRole("heading", { name: "Görüşme sınırı" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(getMeetingCap).not.toHaveBeenCalled();
  });

  it("reads in English", async () => {
    vi.mocked(getMeetingCap).mockResolvedValue({
      limit: 4,
      period: MeetingCapPeriod.Month,
      used: 1,
    });
    renderWithQueryClient(
      <InLocale locale="en">
        <MentorMeetingCapSetting />
      </InLocale>,
    );

    expect(
      await screen.findByText("1/4 meetings this month"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("switch", { name: "Limit my meetings" }),
    ).toBeInTheDocument();
  });
});
