"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import { LanguageSwitch } from "@/components/common/language-switch";
import { ModalDialog } from "@/components/common/modal-dialog";
import { useAppSession } from "@/components/providers/session-provider";
import { MentorRequestSettingsLink } from "@/components/settings/mentor-request-settings-link";
import { NotificationPreferencesList } from "@/components/settings/notification-preferences-list";
import { usePasswordReset } from "@/hooks/use-password-reset";
import { useGivenRecordingConsents } from "@/hooks/use-recording-consent";
import { ENGLISH_ENABLED } from "@/lib/i18n";
import { RECORDING_CONSENTS_PATH } from "@/lib/recording-consent";
import { roleWorkspace } from "@/lib/role-workspace";
import { accountDeletionHref } from "@/lib/self-deletion";

/** The account-menu items that open a dialog instead of a page. */
export enum AccountDialog {
  Settings = "settings",
  Notifications = "notifications",
}

const PANEL_CLASS =
  "w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl outline-none";

function DialogFrame({
  id,
  title,
  onClose,
  children,
}: {
  id: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useTranslations("accountDialogs");
  return (
    <ModalDialog labelledBy={id} onClose={onClose} panelClassName={PANEL_CLASS}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-base font-semibold">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="rounded-md px-2 text-lg leading-none text-[#858c96] hover:text-[#22262b]"
        >
          ×
        </button>
      </div>
      <div className="mt-4">{children}</div>
    </ModalDialog>
  );
}

export function AccountSettingsDialog({
  onClose,
  onOpenNotifications,
}: {
  onClose: () => void;
  /** Opens the notification preferences instead; left out where that dialog does not exist. */
  onOpenNotifications?: (() => void) | undefined;
}) {
  const session = useAppSession();
  const { isSendingReset, sendPasswordReset } = usePasswordReset();
  const { personalInfoHref } = roleWorkspace(session?.role);
  const deletionHref = accountDeletionHref(session);
  const givenConsents = useGivenRecordingConsents();
  const t = useTranslations("accountDialogs");

  return (
    <DialogFrame
      id="account-settings-title"
      title={t("settingsTitle")}
      onClose={onClose}
    >
      <dl className="space-y-4 text-sm">
        <div>
          <dt className="text-xs text-[#858c96]">{t("email")}</dt>
          <dd className="mt-0.5 break-all font-medium">
            {session?.email ?? ""}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[#858c96]">{t("password")}</dt>
          <dd className="mt-1.5">
            <button
              type="button"
              onClick={() => void sendPasswordReset()}
              disabled={isSendingReset}
              className="rounded-lg border border-[#d6dade] px-3 py-1.5 text-xs font-semibold text-[#515861] disabled:opacity-60"
            >
              {isSendingReset ? t("sending") : t("resetPassword")}
            </button>
            <p className="mt-1.5 text-xs text-[#858c96]">{t("resetHint")}</p>
          </dd>
        </div>
        {ENGLISH_ENABLED ? (
          <div>
            <dt className="text-xs text-[#858c96]">{t("language")}</dt>
            <dd className="mt-1.5">
              <LanguageSwitch />
            </dd>
          </div>
        ) : null}
      </dl>
      {personalInfoHref ? (
        <Link
          href={personalInfoHref}
          onClick={onClose}
          className="mt-5 inline-block text-sm font-semibold text-[#1583d6] hover:underline"
        >
          {t("editPersonal")}
        </Link>
      ) : null}
      {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
      {onOpenNotifications ? (
        <button
          type="button"
          onClick={onOpenNotifications}
          className="mt-3 block text-sm! font-semibold! text-[#1583d6] hover:underline"
        >
          {t("openNotifications")}
        </button>
      ) : null}
      {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
      {givenConsents.meetings.length ? (
        <Link
          href={RECORDING_CONSENTS_PATH}
          onClick={onClose}
          className="mt-3 block text-sm font-semibold text-[#1583d6] hover:underline"
        >
          {t("recordingConsents")}
        </Link>
      ) : null}
      {/* TEST UI: placeholder until the design team's screen; replace when it arrives. */}
      {deletionHref ? (
        <Link
          href={deletionHref}
          onClick={onClose}
          className="mt-3 block text-sm font-semibold text-[#c2410c] hover:underline"
        >
          {t("deleteAccount")}
        </Link>
      ) : null}
    </DialogFrame>
  );
}

export function NotificationPreferencesDialog({
  onClose,
}: {
  onClose: () => void;
}) {
  const t = useTranslations("accountDialogs");

  return (
    <DialogFrame
      id="notification-preferences-title"
      title={t("notificationsTitle")}
      onClose={onClose}
    >
      <NotificationPreferencesList />
      <MentorRequestSettingsLink
        className="mt-3 border-t border-[#e4e7ea] pt-4"
        onNavigate={onClose}
      />
    </DialogFrame>
  );
}

/** The account dialog that is open, if any; the settings lead on to the notification preferences. */
export function AccountDialogs({
  open,
  onChange,
}: {
  open: AccountDialog | null;
  onChange: (dialog: AccountDialog | null) => void;
}) {
  if (open === AccountDialog.Settings) {
    return (
      <AccountSettingsDialog
        onClose={() => onChange(null)}
        onOpenNotifications={() => onChange(AccountDialog.Notifications)}
      />
    );
  }
  if (open === AccountDialog.Notifications) {
    return <NotificationPreferencesDialog onClose={() => onChange(null)} />;
  }
  return null;
}
