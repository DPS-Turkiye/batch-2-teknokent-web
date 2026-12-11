"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";

import { AppShell } from "@/components/hoc/app-shell";
import { MentorRequestPauseSetting } from "@/components/settings/mentor-request-pause-setting";
import { NotificationPreferencesList } from "@/components/settings/notification-preferences-list";

/**
 * The notification preferences as a page of their own, so the List-Unsubscribe link in every notification e-mail
 * has somewhere to land. AppShell draws each role's own menu, so the page serves mentors, mentees and staff alike.
 */
export function NotificationSettingsView() {
  const t = useTranslations("accountDialogs");

  return (
    <AppShell title={t("notificationsTitle")}>
      <div className="mx-auto w-full max-w-xl px-4 py-8 sm:px-8">
        {/* Under the title bar, not in it: the bar cuts its subtitle to one line, which a phone would truncate. */}
        <p className="text-sm text-[#676e78]">{t("notificationsIntro")}</p>
        <section
          aria-label={t("notificationsTitle")}
          className="mt-4 rounded-2xl border border-[#e4e7ea] bg-white px-6 py-3"
        >
          <NotificationPreferencesList />
        </section>
        <MentorRequestPauseSetting className="mt-4 rounded-2xl border border-[#e4e7ea] bg-white px-6 py-4" />
      </div>
    </AppShell>
  );
}
