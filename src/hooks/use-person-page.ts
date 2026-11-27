"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";

import { useAppSession } from "@/components/providers/session-provider";
import { mentorshipRequestsQueryKey } from "@/hooks/use-mentorship-requests";
import { useTopicLabel } from "@/hooks/use-option-label";
import { UserRole } from "@/interfaces/session";
import { getMentorRequests } from "@/lib/client/mentor-requests";
import { getPersonPublicProfile } from "@/lib/client/person-public-profile";
import { hasPermission } from "@/lib/permissions";
import {
  personPageRedirect,
  personStartupHref,
  requestsFromPerson,
} from "@/lib/person-page";
import { formatShortDate } from "@/lib/utils";
import type { PersonRequestRow } from "@/types/person-page";

export const personPublicProfileQueryKey = (userId: string) =>
  ["person-public-profile", userId] as const;

/** The person page a profile picture opens: the public profile, and for a mentor the requests this person sent them. */
export function usePersonPage(personId: string) {
  const session = useAppSession();
  const router = useRouter();
  const locale = useLocale();
  const topicLabel = useTopicLabel();
  // The permission, not the primary role: whoever may open a mentee's picture also gets the mentor's view here.
  const viewerIsMentor = hasPermission(session, UserRole.Mentor);
  const isOwnProfile =
    session?.role === UserRole.Mentee && session.userId === personId;

  const profileQuery = useQuery({
    queryKey: personPublicProfileQueryKey(personId),
    queryFn: () => getPersonPublicProfile(personId),
    enabled: Boolean(personId) && !isOwnProfile,
  });
  const requestsQuery = useQuery({
    queryKey: mentorshipRequestsQueryKey(UserRole.Mentor),
    queryFn: () => getMentorRequests(UserRole.Mentor),
    enabled: viewerIsMentor,
  });

  const person = profileQuery.data ?? null;
  const redirectTo = personPageRedirect(session, personId, person);
  useEffect(() => {
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  // Hidden until the mentor's list arrives, so "no requests" never stands in for "not loaded yet".
  const requests = useMemo<PersonRequestRow[] | null>(
    () =>
      viewerIsMentor && requestsQuery.data
        ? requestsFromPerson(requestsQuery.data, personId).map((request) => ({
            ...request,
            topic: topicLabel(request.supportArea),
            date: formatShortDate(request.createdAt, locale),
          }))
        : null,
    [viewerIsMentor, requestsQuery.data, personId, topicLabel, locale],
  );

  return {
    homeHref:
      session?.role === UserRole.Mentor ? "/mentor-dashboard" : "/dashboard",
    isLoading: profileQuery.isLoading,
    error: profileQuery.error?.message ?? null,
    redirecting: redirectTo !== null,
    redirectingOwn: isOwnProfile,
    person: redirectTo === null ? person : null,
    startupHref: person ? personStartupHref(session, person) : null,
    requests,
    requestsFailed: viewerIsMentor && requestsQuery.isError,
    mentorHome: session?.role === UserRole.Mentor,
    menteeHome: session?.role === UserRole.Mentee,
  };
}
