"use client";

import { useLocale } from "next-intl";
import { useMemo, useState } from "react";

import { useTopicLabel } from "@/hooks/use-option-label";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import {
  mentorshipThreads,
  topicTabs,
  type MessagingRole,
} from "@/lib/mentorship-messages";

/**
 * The web Mesajlar's mentorship chats: one thread per mentor or startup, and the request whose topic is open.
 * `linkedId` is the request a link names; it opens whenever the link changes.
 */
export function useMentorshipThreads(
  requests: MentorshipRequest[] | undefined,
  role: MessagingRole,
  linkedId: string | null = null,
) {
  const locale = useLocale();
  const topicLabel = useTopicLabel();
  const threads = useMemo(
    () => mentorshipThreads(requests ?? [], role),
    [requests, role],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [syncedLink, setSyncedLink] = useState(linkedId);
  if (syncedLink !== linkedId) {
    setSyncedLink(linkedId);
    setSelectedId(null);
  }

  const open = threads.flatMap((thread) => thread.topics);
  const byId = (id: string | null) => open.find((request) => request.id === id);
  const active =
    byId(selectedId) ??
    byId(linkedId) ??
    byId(openedId) ??
    threads[0]?.newest ??
    null;
  // Rows move with every new message. The open chat must not: a reply being typed would go to someone else.
  if (active && active.id !== openedId) setOpenedId(active.id);

  const activeThread =
    threads.find((thread) => active && thread.topics.includes(active)) ?? null;

  return {
    active,
    activeThread,
    select: setSelectedId,
    threads,
    topics:
      active && activeThread
        ? topicTabs(activeThread.topics, active.id, role, {
            locale,
            topicLabel,
          })
        : [],
  };
}
