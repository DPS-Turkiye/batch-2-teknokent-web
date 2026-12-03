"use client";

import { useCallback } from "react";

import { useAppSession } from "@/components/providers/session-provider";
import { useMentorStartupIds } from "@/hooks/use-member-profile-links";
import { UserRole } from "@/interfaces/session";
import { hasPermission } from "@/lib/permissions";
import { menteePictureHref } from "@/lib/profile-picture-links";

/** Where a mentee's picture leads for the signed-in mentor; null (a plain picture) for anyone else. */
export function useMenteePictureHref() {
  const session = useAppSession();
  const mentorStartupIds = useMentorStartupIds();
  const viewerId = hasPermission(session, UserRole.Mentor)
    ? (session?.userId ?? null)
    : null;
  return useCallback(
    (person: { userId: string; organizationId: string | null | undefined }) =>
      viewerId === null
        ? null
        : menteePictureHref(person, viewerId, mentorStartupIds),
    [viewerId, mentorStartupIds],
  );
}
