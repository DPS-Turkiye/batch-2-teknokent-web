// TEST UI: placeholder until the design team's screen; replace when it arrives.
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthPage } from "@/components/auth/auth-shell";
import { RECORDING_CONSENT_TEXT_VERSION } from "@/lib/recording-consent";
import { RECORDING_NOTICE_SECTIONS } from "@/lib/recording-notice";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("recordingNotice");
  // Search engines stay away while the text is a draft.
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** RECORDING_NOTICE_PATH: open without signing in, linked from the consent question. */
export default async function RecordingNoticePage() {
  const t = await getTranslations("recordingNotice");
  return (
    <AuthPage>
      <article className="mx-auto max-w-2xl space-y-6">
        <header className="space-y-3">
          <h1 className="text-2xl font-bold text-[#22262b]">{t("title")}</h1>
          <p className="rounded-lg bg-[#fff4ec] px-3 py-2 text-sm font-semibold text-[#9e4400]">
            {t("draft")}
          </p>
          <p className="text-xs text-[#676e78]">
            {t("version", { version: RECORDING_CONSENT_TEXT_VERSION })}
          </p>
        </header>
        {RECORDING_NOTICE_SECTIONS.map((section) => (
          <section key={section} className="space-y-1">
            <h2 className="text-base font-semibold text-[#22262b]">
              {t(`sections.${section}.title`)}
            </h2>
            <p className="text-sm leading-6 text-[#4a5059]">
              {t(`sections.${section}.body`)}
            </p>
          </section>
        ))}
      </article>
    </AuthPage>
  );
}
