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
};

/**
 * The join link of a meeting: a window beside the page on a computer, a tab everywhere else. With `meeting`, someone
 * who has not answered whether the meeting assistant may record is asked first.
 */
export function MeetingJoinLink({
  meeting,
  ...link
}: JoinLinkProps & { meeting?: JoinedMeeting | null | undefined }) {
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
}: JoinLinkProps & { askFirst?: () => boolean }) {
  const join = (event: MouseEvent<HTMLAnchorElement>) => {
    // The link can sit inside a card that is itself clickable.
    event.stopPropagation();
    if (askFirst?.()) {
      event.preventDefault();
      return;
    }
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
      className={className}
    >
      {children}
    </a>
  );
}
