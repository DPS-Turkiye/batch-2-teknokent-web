// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { UnreadBadge } from "@/components/common/unread-badge";
import type { TopicTab } from "@/lib/mentorship-messages";

/** The topics of one chat, a tab per request; nothing while there is only one. */
export function RequestTopicTabs({
  topics,
  accent,
  onSelect,
  className = "",
}: {
  topics: TopicTab[];
  accent: { strong: string; soft: string };
  onSelect: (id: string) => void;
  className?: string;
}) {
  const t = useTranslations("mobile.chat");
  const current = useRef<HTMLButtonElement>(null);
  const currentId = topics.find((topic) => topic.isCurrent)?.id;
  // Many topics scroll inside the strip, so a linked one may start out of sight.
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest" });
  }, [currentId]);

  if (topics.length < 2) return null;
  return (
    <nav
      aria-label={t("topics")}
      className={`flex max-h-[92px] shrink-0 flex-wrap gap-2 overflow-y-auto border-t border-[#eef0f3] py-2.5 ${className}`}
    >
      {topics.map((topic) => (
        <button
          key={topic.id}
          ref={topic.isCurrent ? current : undefined}
          type="button"
          aria-current={topic.isCurrent ? "true" : undefined}
          onClick={() => onSelect(topic.id)}
          style={
            topic.isCurrent
              ? { backgroundColor: accent.soft, borderColor: accent.strong }
              : undefined
          }
          className={`flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] ${topic.isCurrent ? "font-semibold text-[#22262b]" : "border-[#e4e7ea] text-[#676e78] hover:bg-[#fafbfc]"}`}
        >
          <span className="truncate">{topic.label}</span>{" "}
          <UnreadBadge count={topic.unreadCount} color={accent.strong} />
        </button>
      ))}
    </nav>
  );
}
