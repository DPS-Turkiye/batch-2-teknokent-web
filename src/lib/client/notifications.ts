import type { NotificationPreferences } from "@/interfaces/notification";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import type { DashboardNotification } from "@/types/landing";

// On the session cookie alone, never the tab's Firebase token: the API trusts a token over its cookie, and the
// bell asks as soon as a page loads, before a login of someone else's left in the tab can be dropped.
const NOTIFICATIONS_PATH = "/api/notifications";
const PREFERENCES_PATH = `${NOTIFICATIONS_PATH}/preferences`;
const PUSH_TOKENS_PATH = `${NOTIFICATIONS_PATH}/push-tokens`;

export async function getNotifications() {
  return requireSuccess(
    await backendHttp.get<DashboardNotification[]>(NOTIFICATIONS_PATH),
  );
}

export async function markNotificationRead(id: string) {
  return requireSuccess(
    await backendHttp.patch<DashboardNotification>(
      `${NOTIFICATIONS_PATH}/${encodeURIComponent(id)}/read`,
    ),
  );
}

export async function deleteNotification(id: string) {
  requireSuccess(
    await backendHttp.delete(`${NOTIFICATIONS_PATH}/${encodeURIComponent(id)}`),
  );
}

export async function markAllNotificationsRead() {
  requireSuccess(await backendHttp.patch(`${NOTIFICATIONS_PATH}/read-all`));
}

export async function getNotificationPreferences() {
  return requireSuccess(
    await backendHttp.get<NotificationPreferences>(PREFERENCES_PATH),
  );
}

export async function saveNotificationPreferences(
  preferences: NotificationPreferences,
) {
  return requireSuccess(
    await backendHttp.put<NotificationPreferences>(
      PREFERENCES_PATH,
      preferences,
    ),
  );
}

export async function registerPushToken(token: string) {
  requireSuccess(await backendHttp.post(PUSH_TOKENS_PATH, { token }));
}

export async function unregisterPushToken(token: string) {
  requireSuccess(
    await backendHttp.delete(PUSH_TOKENS_PATH, {
      data: { token },
    }),
  );
}
