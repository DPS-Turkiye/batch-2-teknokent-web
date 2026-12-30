"use client";

import type { MouseEvent, ReactNode } from "react";

import { useConsentBeforeJoin } from "@/hooks/use-recording-consent";
import { openMeetingWindow } from "@/lib/meeting-window";
import type { JoinedMeeting } from "@/lib/recording-consent";
import { httpUrlOrNull } from "@/lib/utils";

type JoinLinkProps = {
  href: string;
  className: string;
  children: ReactNode;
  /** Called once the link is followed. */
  onJoin?: () => void;
};

/**
 * The join link of a meeting: a window beside the page on a computer, a tab everywhere else. With `meeting`, someone
 * who has not answered whether the meeting assistant may record is asked first.
 */
export function MeetingJoinLink({
  meeting,
  ...link
}: JoinLinkProps & {
  /** Required, so no screen leaves the question out unnoticed; null for a link that is not to ask. */
  meeting: JoinedMeeting | null;
}) {
  return meeting ? (
    <AskingJoinLink meeting={meeting} {...link} />
  ) : (
    <JoinAnchor {...link} />
  );
}

function AskingJoinLink({
  meeting,
  ...link
}: JoinLinkProps & { meeting: JoinedMeeting }) {
  const askFirst = useConsentBeforeJoin(meeting, link.href);
  return <JoinAnchor askFirst={askFirst} {...link} />;
}

function JoinAnchor({
  href,
  className,
  children,
  askFirst,
  onJoin,
}: JoinLinkProps & { askFirst?: () => boolean }) {
  const join = (event: MouseEvent<HTMLAnchorElement>) => {
    // The link can sit inside a card that is itself clickable.
    event.stopPropagation();
    if (askFirst?.()) {
      event.preventDefault();
      return;
    }
    onJoin?.();
    const asked = event.metaKey || event.ctrlKey || event.shiftKey;
    const target = httpUrlOrNull(href);
    if (asked || event.altKey || !target) return;
    if (openMeetingWindow(target)) event.preventDefault();
  };
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={join}
      onAuxClick={(event) => {
        // The middle button opens a tab without a click event.
        if (event.button === 1 && askFirst?.()) event.preventDefault();
      }}
      className={className}
    >
      {children}
    </a>
  );
}
