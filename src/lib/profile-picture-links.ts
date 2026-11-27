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
