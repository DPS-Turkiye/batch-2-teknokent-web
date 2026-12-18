"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";
import Link from "next/link";

import { useSession } from "@/components/providers/session-provider";
import { UserRole } from "@/interfaces/session";
import { MEETING_PREFERENCES_ID } from "@/lib/mentor-meeting-cap";

/** Where a mentor's request settings were: they now sit on Profilim, so this points there; nothing for others. */
export function MentorRequestSettingsLink({
  className,
  onNavigate,
}: {
  className: string;
  onNavigate?: () => void;
}) {
  const t = useTranslations("mentorRequestPause");
  const { session } = useSession();
  if (session?.role !== UserRole.Mentor) return null;

  return (
    <section className={className}>
      <h2 className="text-sm font-semibold text-[#22262b]">{t("title")}</h2>
      <p className="mt-1 text-xs text-[#858c96]">{t("movedHint")}</p>
      <Link
        href={`/mentor-profile#${MEETING_PREFERENCES_ID}`}
        onClick={() => onNavigate?.()}
        className="mt-2 inline-flex text-sm font-semibold text-[#26a4ff] hover:underline"
      >
        {t("movedLink")}
      </Link>
    </section>
  );
}
