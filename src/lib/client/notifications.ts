import type { NotificationPreferences } from "@/interfaces/notification";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { optionalBearerHeader } from "@/lib/client/bearer";
import type { DashboardNotification } from "@/types/landing";

const NOTIFICATIONS_PATH = "/api/notifications";
const PREFERENCES_PATH = `${NOTIFICATIONS_PATH}/preferences`;
const PUSH_TOKENS_PATH = `${NOTIFICATIONS_PATH}/push-tokens`;

async function signed() {
  return { headers: await optionalBearerHeader() };
}

export async function getNotifications() {
  return requireSuccess(
    await backendHttp.get<DashboardNotification[]>(
      NOTIFICATIONS_PATH,
      await signed(),
    ),
  );
}

export async function markNotificationRead(id: string) {
  return requireSuccess(
    await backendHttp.patch<DashboardNotification>(
      `${NOTIFICATIONS_PATH}/${encodeURIComponent(id)}/read`,
      undefined,
      await signed(),
    ),
  );
}

export async function deleteNotification(id: string) {
  requireSuccess(
    await backendHttp.delete(
      `${NOTIFICATIONS_PATH}/${encodeURIComponent(id)}`,
      await signed(),
    ),
  );
}

export async function markAllNotificationsRead() {
  requireSuccess(
    await backendHttp.patch(
      `${NOTIFICATIONS_PATH}/read-all`,
      undefined,
      await signed(),
    ),
  );
}

export async function getNotificationPreferences() {
  return requireSuccess(
    await backendHttp.get<NotificationPreferences>(
      PREFERENCES_PATH,
      await signed(),
    ),
  );
}

export async function saveNotificationPreferences(
  preferences: NotificationPreferences,
) {
  return requireSuccess(
    await backendHttp.put<NotificationPreferences>(
      PREFERENCES_PATH,
      preferences,
      await signed(),
    ),
  );
}

export async function registerPushToken(token: string) {
  requireSuccess(
    await backendHttp.post(PUSH_TOKENS_PATH, { token }, await signed()),
  );
}

export async function unregisterPushToken(token: string) {
  requireSuccess(
    await backendHttp.delete(PUSH_TOKENS_PATH, {
      data: { token },
      ...(await signed()),
    }),
  );
}
