import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import type { PersonPublicProfile } from "@/interfaces/person-public-profile";
import { UserRole } from "@/interfaces/session";
import { mentorRequestStartupHref } from "@/lib/mentorship-workspace";
import { hasPermission } from "@/lib/permissions";
import {
  organizationStartupHref,
  programPersonHref,
} from "@/lib/program-links";

type Viewer = {
  userId: string;
  role: UserRole;
  organizationId?: string | null | undefined;
};

/** Where the person page sends the viewer instead: a mentor to their mentor page, a mentee's own page to Profilim. */
export function personPageRedirect(
  viewer: Viewer | null,
  personId: string,
  person: Pick<PersonPublicProfile, "role"> | null,
) {
  if (viewer?.role === UserRole.Mentee && viewer.userId === personId) {
    return "/profile/personal";
  }
  return person?.role === UserRole.Mentor
    ? programPersonHref({ userId: personId, isMentor: true })
    : null;
}

/** The person's startup page for the viewer: the mentor's view of it, the team's own page, or none. */
export function personStartupHref(
  viewer: Viewer | null,
  person: Pick<PersonPublicProfile, "organizationId" | "personalOrganization">,
) {
  if (!viewer || !person.organizationId || person.personalOrganization) {
    return null;
  }
  if (hasPermission(viewer, UserRole.Mentor)) {
    return organizationStartupHref(person.organizationId);
  }
  return viewer.organizationId === person.organizationId ? "/startup" : null;
}

/** The requests this person sent the signed-in mentor, newest first, each opening its page on the mentor's side. */
export function requestsFromPerson(
  requests: readonly MentorshipRequest[],
  personId: string,
) {
  return requests
    .filter((request) => request.requesterId === personId)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((request) => ({
      id: request.id,
      supportArea: request.supportArea,
      status: request.status,
      createdAt: request.createdAt,
      href: mentorRequestStartupHref(request.id),
    }));
}
