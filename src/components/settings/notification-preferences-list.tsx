"use client";

import { useTranslations } from "next-intl";

import { ToggleSwitch } from "@/components/common/toggle-switch";
import { useNotificationPreferences } from "@/hooks/use-notification-preferences";

/** The role's notification switches, shared by the account-menu dialog and the notification settings page. */
export function NotificationPreferencesList() {
  const notifications = useNotificationPreferences();
  const t = useTranslations("accountDialogs");

  return (
    <>
      {notifications.preferencesLoading ? (
        <p className="text-sm text-[#858c96]">{t("notificationsLoading")}</p>
      ) : notifications.preferences ? (
        <ul className="divide-y divide-[#f0f2f4]">
          {notifications.rows.map((row) => (
            <li key={row.key} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {t(`preferences.${row.key}.label`)}
                </p>
                {t(`preferences.${row.key}.hint`) ? (
                  <p className="text-xs text-[#858c96]">
                    {t(`preferences.${row.key}.hint`)}
                  </p>
                ) : null}
              </div>
              <ToggleSwitch
                label={t(`preferences.${row.key}.label`)}
                checked={notifications.preferences?.[row.key] ?? false}
                onChange={() => notifications.toggle(row.key)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[#d9464b]">{t("notificationsFailed")}</p>
      )}
      {notifications.saveFailed ? (
        <p role="alert" className="mt-2 text-xs text-[#d9464b]">
          {t("saveFailed")}
        </p>
      ) : null}
    </>
  );
}
