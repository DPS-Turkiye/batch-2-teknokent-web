// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";

import { Badge } from "@/components/common/badge";

/** Beside a mentor's capacity in the coordinator's views, while the mentor has new requests turned off. */
export function RequestsPausedBadge({
  paused,
}: {
  paused: boolean | undefined;
}) {
  const t = useTranslations("mentorRequestPause");
  return paused ? <Badge tone="amber">{t("coordinatorBadge")}</Badge> : null;
}
