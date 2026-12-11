import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NotificationSettingsView } from "@/components/settings/notification-settings-view";
import { UserRole, type AppSession } from "@/interfaces/session";
import {
  getRequestPause,
  updateRequestPause,
} from "@/lib/client/mentor-profile";
import {
  getNotificationPreferences,
  saveNotificationPreferences,
} from "@/lib/client/notifications";
import { appSession } from "@test/fixtures/session";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

let session: AppSession;

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ session }),
}));
vi.mock("@/lib/client/notifications", () => ({
  getNotificationPreferences: vi.fn(),
  saveNotificationPreferences: vi.fn(),
}));
vi.mock("@/lib/client/mentor-profile", () => ({
  getRequestPause: vi.fn(),
  updateRequestPause: vi.fn(),
}));
// The shell has its own tests; here it only has to show the title bar it is given.
vi.mock("@/components/hoc/app-shell", () => ({
  AppShell: ({ title, children }: { title?: string; children: ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

const preferences = {
  messages: true,
  meetingReminders: true,
  meetingChanges: true,
  newTasks: false,
  taskDeadlines: true,
  startupActivity: true,
};

function switchNames() {
  const panel = screen.getByRole("region", { name: "Bildirim tercihleri" });
  return within(panel)
    .getAllByRole("switch")
    .map((toggle) => toggle.getAttribute("aria-label"));
}

describe("NotificationSettingsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session = appSession({ role: UserRole.Mentee });
    vi.mocked(getNotificationPreferences).mockResolvedValue({
      ...preferences,
      emails: true,
    });
    vi.mocked(saveNotificationPreferences).mockImplementation(
      async (next) => next,
    );
    vi.mocked(getRequestPause).mockResolvedValue({ paused: false });
    vi.mocked(updateRequestPause).mockImplementation(async (next) => next);
  });

  it("lets a mentor pause new requests from a section of its own", async () => {
    const user = userEvent.setup();
    session = appSession({ role: UserRole.Mentor });
    renderWithQueryClient(<NotificationSettingsView />);

    const section = await screen.findByRole("region", {
      name: "Yeni mentorluk talepleri",
    });
    await user.click(within(section).getByRole("switch"));

    expect(updateRequestPause).toHaveBeenCalledWith({ paused: true });
  });

  it("titles the page and turns the e-mail notifications off from it", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<NotificationSettingsView />);

    expect(
      screen.getByRole("heading", { name: "Bildirim tercihleri" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Hangi bildirimleri almak istediğini seç; değişiklikler hemen kaydedilir.",
      ),
    ).toBeInTheDocument();

    const emails = await screen.findByRole("switch", {
      name: "E-posta bildirimleri",
    });
    await user.click(emails);

    expect(saveNotificationPreferences).toHaveBeenCalledWith(
      { ...preferences, emails: false },
      expect.anything(),
    );
    expect(emails).toHaveAttribute("aria-checked", "false");
  });

  it.each([
    [
      UserRole.Mentee,
      [
        "Mesajlar",
        "Görüşme hatırlatmaları",
        "Yeni görev atandığında",
        "Görev son tarihi",
        "E-posta bildirimleri",
      ],
    ],
    [
      UserRole.Mentor,
      [
        "Mesajlar",
        "Görüşme hatırlatmaları",
        "Görüşme değişiklikleri",
        "Startup aktiviteleri",
        "E-posta bildirimleri",
      ],
    ],
    [UserRole.Coordinator, ["Mesajlar", "E-posta bildirimleri"]],
    [UserRole.Admin, ["Mesajlar", "E-posta bildirimleri"]],
  ])("gives a %s the switches of their role", async (role, names) => {
    session = appSession({ role });
    renderWithQueryClient(<NotificationSettingsView />);

    await screen.findByRole("switch", { name: "Mesajlar" });
    expect(switchNames()).toEqual(names);
  });

  it("reads in English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <NotificationSettingsView />
      </InLocale>,
    );

    expect(
      screen.getByRole("heading", { name: "Notification preferences" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Choose which notifications you get; changes are saved right away.",
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("switch", { name: "E-mail notifications" }),
    ).toBeInTheDocument();
  });
});
