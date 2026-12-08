import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { NotificationSettingsView } from "@/components/settings/notification-settings-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  return { title: t("notificationSettings") };
}

/** The page the List-Unsubscribe header of every notification e-mail opens (NOTIFICATION_SETTINGS_PATH). */
export default function NotificationSettingsPage() {
  return <NotificationSettingsView />;
}
