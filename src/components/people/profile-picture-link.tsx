"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

import { usePersonProfileHref } from "@/hooks/use-person-profile-href";
import { useMenteePictureHref } from "@/hooks/use-profile-picture-links";
import { mentorPictureHref } from "@/lib/profile-picture-links";

/**
 * A person's picture as the way to their profile; just the picture when the viewer may not open it. Put it
 * beside a row's own link or button, never inside one: a link inside a link is invalid and clicks twice.
 */
export function ProfilePictureLink({
  href,
  name,
  children,
}: {
  href: string | null;
  name: string;
  children: ReactNode;
}) {
  const t = useTranslations("profilePicture");
  if (!href) return children;
  return (
    <Link
      href={href}
      aria-label={t("open", { name })}
      // z-10: cards stretch their title link over the whole card (after:inset-0); the picture must sit above it.
      className="relative z-10 inline-flex shrink-0 rounded-full transition-opacity after:absolute after:-inset-2 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#26a4ff] [@media(hover:hover)]:hover:opacity-80"
    >
      {children}
    </Link>
  );
}

/** A mentor's picture on a mentee's screen: opens the mentor page. */
export function MentorPictureLink({
  userId,
  name,
  children,
}: {
  userId: string | null | undefined;
  name: string;
  children: ReactNode;
}) {
  return (
    <ProfilePictureLink
      href={userId ? mentorPictureHref(userId) : null}
      name={name}
    >
      {children}
    </ProfilePictureLink>
  );
}

/** A mentee's picture on a mentor's screen: opens their page while the mentor may read it. */
export function MenteePictureLink({
  userId,
  organizationId,
  name,
  children,
}: {
  userId: string | null | undefined;
  organizationId: string | null | undefined;
  name: string;
  children: ReactNode;
}) {
  const href = useMenteePictureHref();
  return (
    <ProfilePictureLink
      href={userId ? href({ userId, organizationId }) : null}
      name={name}
    >
      {children}
    </ProfilePictureLink>
  );
}

/** A mentor's or mentee's picture on an admin or coordinator screen: opens the staff profile page. */
export function StaffPictureLink({
  userId,
  name,
  children,
}: {
  userId: string | null | undefined;
  name: string;
  children: ReactNode;
}) {
  const profileHref = usePersonProfileHref();
  return (
    <ProfilePictureLink href={userId ? profileHref(userId) : null} name={name}>
      {children}
    </ProfilePictureLink>
  );
}
