"use client";

import { useState } from "react";

import {
  openQuestions,
  type MentorshipThread,
} from "@/lib/mentorship-messages";

/** The mentor's question the mentee chose to answer; the next message then answers it instead of being a plain one. */
export function useChatAnswer(thread: MentorshipThread | null) {
  const [requestId, setRequestId] = useState<string | null>(null);
  return {
    // Gone once it is answered or another chat is open.
    question:
      (thread ? openQuestions(thread) : []).find(
        (question) => question.requestId === requestId,
      ) ?? null,
    start: (id: string) => setRequestId(id),
    cancel: () => setRequestId(null),
    /** After an answer was sent; a question picked in the meantime stays picked. */
    finish: (id: string) =>
      setRequestId((current) => (current === id ? null : current)),
  };
}
