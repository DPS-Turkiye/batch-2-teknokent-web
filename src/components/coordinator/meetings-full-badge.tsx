// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";

import { Badge } from "@/components/common/badge";
import type { MeetingCapPeriod } from "@/interfaces/mentor";

/** Beside a mentor's capacity in the coordinator's views, while their week or month of meetings is full. */
export function MeetingsFullBadge({
  period,
}: {
  period: MeetingCapPeriod | null | undefined;
}) {
  const t = useTranslations("mentorMeetingCap");
  return period ? <Badge tone="amber">{t(`full.${period}`)}</Badge> : null;
}
