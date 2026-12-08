import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NotificationPreferencesList } from "@/components/settings/notification-preferences-list";
import { UserRole, type AppSession } from "@/interfaces/session";
import {
  getNotificationPreferences,
  saveNotificationPreferences,
} from "@/lib/client/notifications";
import { appSession } from "@test/fixtures/session";
import { renderWithQueryClient } from "@test/test-utils";

let session: AppSession | null;
let sessionLoading: boolean;

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ session, isLoading: sessionLoading }),
}));
vi.mock("@/lib/client/notifications", () => ({
  getNotificationPreferences: vi.fn(),
  saveNotificationPreferences: vi.fn(),
}));

const preferences = {
  messages: true,
  meetingReminders: true,
  meetingChanges: true,
  newTasks: false,
  taskDeadlines: true,
  startupActivity: true,
};

describe("NotificationPreferencesList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session = appSession({ role: UserRole.Mentee });
    sessionLoading = false;
  });

  it("says the switches are loading until they arrive", async () => {
    vi.mocked(getNotificationPreferences).mockResolvedValue(preferences);
    renderWithQueryClient(<NotificationPreferencesList />);

    expect(
      screen.getByText("Bildirim ayarları yükleniyor…"),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("switch", { name: "Mesajlar" }),
    ).toBeInTheDocument();
  });

  // Opened cold from an e-mail link, a mentor must not see the mentee's switches while the session loads.
  it("keeps loading until the session says whose switches to show", async () => {
    session = null;
    sessionLoading = true;
    vi.mocked(getNotificationPreferences).mockResolvedValue(preferences);
    renderWithQueryClient(<NotificationPreferencesList />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(getNotificationPreferences).toHaveBeenCalled();
    expect(
      screen.getByText("Bildirim ayarları yükleniyor…"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("puts a switch back and says so when its save fails", async () => {
    const user = userEvent.setup();
    vi.mocked(getNotificationPreferences).mockResolvedValue(preferences);
    vi.mocked(saveNotificationPreferences).mockRejectedValue(new Error("down"));
    renderWithQueryClient(<NotificationPreferencesList />);

    const messages = await screen.findByRole("switch", { name: "Mesajlar" });
    await user.click(messages);

    expect(saveNotificationPreferences).toHaveBeenCalledWith(
      { ...preferences, messages: false },
      expect.anything(),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ayar kaydedilemedi. Tekrar dene.",
    );
    expect(messages).toHaveAttribute("aria-checked", "true");
  });
});
