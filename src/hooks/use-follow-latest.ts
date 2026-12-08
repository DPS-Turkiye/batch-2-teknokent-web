"use client";

import { useLayoutEffect, useRef, type RefObject, type UIEvent } from "react";

/** How close to the bottom, in pixels, still counts as reading the newest message. */
export const FOLLOW_LATEST_SLACK_PX = 80;

/**
 * Keeps a scrolling message list on its newest message. Whenever `threadKey`
 * changes (another thread, or the list coming into view) it jumps to the
 * bottom. A new message only pulls the list down while the reader is already
 * near the bottom, or when it is their own message, so a poll does not yank
 * them away from older messages they are reading.
 */
export function useFollowLatest<T extends HTMLElement>({
  threadKey,
  newestId,
  newestIsOwn,
}: {
  threadKey: string;
  newestId: string | undefined;
  newestIsOwn: boolean;
}): { ref: RefObject<T | null>; onScroll: (event: UIEvent<T>) => void } {
  const ref = useRef<T>(null);
  const followedKey = useRef<string | null>(null);
  const followedNewest = useRef<string | undefined>(undefined);
  const atBottom = useRef(true);

  // Layout effect: the jump lands before paint, so an opened thread never flashes its oldest messages.
  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const reopened = followedKey.current !== threadKey;
    // Only a message that just arrived may move the reader; `newestIsOwn` can flip on its own once the session loads.
    const arrived = followedNewest.current !== newestId;
    followedKey.current = threadKey;
    followedNewest.current = newestId;
    if (reopened || (arrived && (atBottom.current || newestIsOwn))) {
      list.scrollTop = list.scrollHeight;
      atBottom.current = true;
    }
  }, [threadKey, newestId, newestIsOwn]);

  return {
    ref,
    onScroll: (event: UIEvent<T>) => {
      const list = event.currentTarget;
      atBottom.current =
        list.scrollHeight - list.scrollTop - list.clientHeight <=
        FOLLOW_LATEST_SLACK_PX;
    },
  };
}
