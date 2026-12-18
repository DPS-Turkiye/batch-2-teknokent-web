// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useLocale, useTranslations } from "next-intl";

import { Badge } from "@/components/common/badge";
import type { MentorMeetingsFull } from "@/interfaces/mentor";
import { firstOpenDayLabel } from "@/lib/mentor-meeting-cap";

/** For a startup: "Bu hafta dolu · ilk uygun: 21 Ara" while the mentor's week or month is full. */
export function MentorMeetingsFullBadge({
  full,
}: {
  full: MentorMeetingsFull | null | undefined;
}) {
  const t = useTranslations("mentorMeetingCap");
  const locale = useLocale();
  if (!full) return null;
  const day = firstOpenDayLabel(full.firstOpen, locale);
  return (
    <Badge tone="amber">
      {day
        ? t("fullUntil", { full: t(`full.${full.period}`), day })
        : t(`full.${full.period}`)}
    </Badge>
  );
}
