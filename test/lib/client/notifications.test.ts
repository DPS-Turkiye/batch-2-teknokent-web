import { beforeEach, describe, expect, it, vi } from "vitest";

import { backendHttp } from "@/lib/client/backend-http";
import {
  markAllNotificationsRead,
  registerPushToken,
  saveNotificationPreferences,
  unregisterPushToken,
} from "@/lib/client/notifications";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);
vi.mock("@/lib/firebase/auth", () => ({
  currentIdToken: vi.fn().mockResolvedValue("id-token"),
}));

const AUTH = { headers: { Authorization: "Bearer id-token" } };

beforeEach(() => {
  vi.clearAllMocks();
  const done = { status: 200, data: {} };
  vi.mocked(backendHttp.patch).mockResolvedValue(done);
  vi.mocked(backendHttp.put).mockResolvedValue(done);
  vi.mocked(backendHttp.post).mockResolvedValue(done);
  vi.mocked(backendHttp.delete).mockResolvedValue(done);
});

describe("notifications client", () => {
  it("marks every notification read", async () => {
    await markAllNotificationsRead();

    expect(backendHttp.patch).toHaveBeenCalledWith(
      "/api/notifications/read-all",
      undefined,
      AUTH,
    );
  });

  it("saves all preferences at once", async () => {
    const preferences = {
      messages: true,
      meetingReminders: false,
      meetingChanges: true,
      newTasks: true,
      taskDeadlines: false,
      startupActivity: true,
    };

    await saveNotificationPreferences(preferences);

    expect(backendHttp.put).toHaveBeenCalledWith(
      "/api/notifications/preferences",
      preferences,
      AUTH,
    );
  });

  it("registers and removes this browser's push token", async () => {
    await registerPushToken("fcm");
    await unregisterPushToken("fcm");

    expect(backendHttp.post).toHaveBeenCalledWith(
      "/api/notifications/push-tokens",
      { token: "fcm" },
      AUTH,
    );
    expect(backendHttp.delete).toHaveBeenCalledWith(
      "/api/notifications/push-tokens",
      { data: { token: "fcm" }, ...AUTH },
    );
  });

  it("fails when the backend refuses, rather than taking its error for an answer", async () => {
    vi.mocked(backendHttp.put).mockResolvedValue({ status: 500, data: {} });

    await expect(
      saveNotificationPreferences({
        messages: true,
        meetingReminders: true,
        meetingChanges: true,
        newTasks: true,
        taskDeadlines: true,
        startupActivity: true,
      }),
    ).rejects.toMatchObject({ status: 500 });
  });
});
