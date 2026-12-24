"use client";

import { useTranslations } from "next-intl";

/** How many messages in a chat the viewer has not read; nothing when there are none. */
export function UnreadBadge({
  count,
  color,
}: {
  count: number;
  color: string;
}) {
  const t = useTranslations("programThreads");
  if (count === 0) return null;
  return (
    <span
      role="img"
      className="grid min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-[10px] font-semibold text-white"
      style={{ backgroundColor: color }}
      aria-label={t("unread", { count })}
    >
      {count}
    </span>
  );
}
