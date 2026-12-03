import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { programPersonHref } from "@/lib/program-links";

/** A mentor's picture, for a mentee: the mentor page, which every mentee may open (it is how they pick one). */
export function mentorPictureHref(userId: string) {
  return programPersonHref({ userId, isMentor: true });
}

/**
 * A mentee's picture, for a mentor: their page while a live request or a mentorship ties the mentor to the
 * mentee's startup (as the backend checks), otherwise nothing to open. A mentor's own picture opens nothing.
 */
export function menteePictureHref(
  person: { userId: string; organizationId: string | null | undefined },
  viewerId: string,
  mentorStartupIds: ReadonlySet<string>,
) {
  if (person.userId === viewerId || !person.organizationId) return null;
  return mentorStartupIds.has(person.organizationId)
    ? programPersonHref({ userId: person.userId })
    : null;
}

/**
 * The requester whose initials stand for a request on the mentor's screens: a personal team's request shows the
 * person, not a startup. Null when the picture is the startup's.
 */
export function soloRequester(
  request: Pick<
    MentorshipRequest,
    "organizationId" | "organizationName" | "requesterId" | "requesterName"
  >,
) {
  return !request.organizationName && request.requesterName
    ? {
        userId: request.requesterId,
        organizationId: request.organizationId,
        name: request.requesterName,
      }
    : null;
}
