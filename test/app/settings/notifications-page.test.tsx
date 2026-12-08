import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import NotificationSettingsPage, {
  generateMetadata,
} from "@/app/settings/notifications/page";

vi.mock("@/components/settings/notification-settings-view", () => ({
  NotificationSettingsView: () => <p>Bildirim ayarları görünümü</p>,
}));

describe("NotificationSettingsPage", () => {
  it("names the tab and shows the notification settings", async () => {
    expect(await generateMetadata()).toEqual({
      title: "Bildirim tercihleri",
    });

    render(<NotificationSettingsPage />);
    expect(screen.getByText("Bildirim ayarları görünümü")).toBeInTheDocument();
  });
});
