"use client";

import { useMemo, useState } from "react";

import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import {
  mentorshipThreads,
  threadWithRequest,
  type MessagingRole,
} from "@/lib/mentorship-messages";

/**
 * The web Mesajlar's mentorship chats, one per person, and the open one. `linkedId` is the request a link names; its
 * chat opens whenever the link changes.
 */
export function useMentorshipThreads(
  requests: MentorshipRequest[] | undefined,
  role: MessagingRole,
  viewerId: string,
  linkedId: string | null = null,
) {
  const threads = useMemo(
    () => mentorshipThreads(requests ?? [], role, viewerId),
    [requests, role, viewerId],
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [openedKey, setOpenedKey] = useState<string | null>(null);
  const [syncedLink, setSyncedLink] = useState(linkedId);
  if (syncedLink !== linkedId) {
    setSyncedLink(linkedId);
    setSelectedKey(null);
  }

  const byKey = (key: string | null) =>
    threads.find((thread) => thread.key === key);
  const active =
    byKey(selectedKey) ??
    threadWithRequest(threads, linkedId) ??
    byKey(openedKey) ??
    threads[0] ??
    null;
  // Rows move with every new message. The open chat must not: a reply being typed would go to someone else.
  if (active && active.key !== openedKey) setOpenedKey(active.key);

  return { active, select: setSelectedKey, threads };
}
