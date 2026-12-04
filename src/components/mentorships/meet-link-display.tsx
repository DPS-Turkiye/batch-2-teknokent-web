"use client";

import { useTranslations } from "next-intl";

import { MeetingJoinLink } from "@/components/meeting-join-link";
import { meetLinkHref } from "@/lib/meet-link";

export function MeetLinkDisplay({
  meetLink,
  pending = false,
  className = "",
}: {
  meetLink?: string | null | undefined;
  /** The backend is still making the link, so it is on its way rather than missing. */
  pending?: boolean;
  className?: string;
}) {
  const t = useTranslations("meetLink");
  if (!meetLink) {
    return (
      <p
        role={pending ? "status" : undefined}
        className={`text-[13px] text-[#858c96] ${className}`}
      >
        {pending ? t("pending") : t("missing")}
      </p>
    );
  }

  return (
    <MeetingJoinLink
      href={meetLinkHref(meetLink)}
      className={`block truncate text-[13px] font-medium text-[var(--ms-accent,#e86f22)] hover:underline ${className}`}
    >
      {meetLink}
    </MeetingJoinLink>
  );
}
