"use client";

import { useLocale, useTranslations } from "next-intl";

import { useTopicLabel } from "@/hooks/use-option-label";
import type { ChatEvent } from "@/lib/mentorship-messages";
import { formatDayMonth } from "@/lib/utils";

/** The words of a mentorship chat that belong to its requests, the same on the web and the phone. */
export function useChatTexts() {
  const t = useTranslations("generalChat");
  const locale = useLocale();
  const topicLabel = useTopicLabel();
  return {
    event: ({
      event,
      at,
      topic,
    }: {
      event: ChatEvent;
      at: string;
      topic: string;
    }) =>
      t(`event.${event}`, {
        date: formatDayMonth(new Date(at), locale),
        topic: topicLabel(topic),
      }),
    question: (topic: string) => t("question", { topic: topicLabel(topic) }),
    answering: (topic: string) => t("answering", { topic: topicLabel(topic) }),
  };
}
