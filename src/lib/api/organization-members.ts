import "server-only";

import type { OrganizationMemberInput } from "@/interfaces/organization-member";
import { HttpMethod } from "@/lib/http-method";
import { backendRequest } from "@/lib/server/backend-client";

/** The team, admins and its coordinators get e-mails; its mentors get the list without them; anyone else 404. */
export function fetchOrganizationMembers(
  organizationId: string,
  actorId: string,
) {
  return backendRequest({
    method: HttpMethod.Get,
    url: `/api/organizations/${encodeURIComponent(organizationId)}/members`,
    params: { actorId },
  });
}

export function createOrganizationMember(
  organizationId: string,
  actorId: string,
  payload: OrganizationMemberInput,
) {
  return backendRequest({
    method: HttpMethod.Post,
    url: `/api/organizations/${encodeURIComponent(organizationId)}/members`,
    data: { ...payload, actorId },
  });
}

function memberUrl(organizationId: string, memberId: string) {
  return `/api/organizations/${encodeURIComponent(organizationId)}/members/${encodeURIComponent(memberId)}`;
}

export function updateOrganizationMember(
  organizationId: string,
  memberId: string,
  actorId: string,
  payload: Record<string, unknown>,
) {
  return backendRequest({
    method: HttpMethod.Patch,
    url: memberUrl(organizationId, memberId),
    data: { ...payload, actorId },
  });
}

export function removeOrganizationMember(
  organizationId: string,
  memberId: string,
  actorId: string,
) {
  return backendRequest({
    method: HttpMethod.Delete,
    url: memberUrl(organizationId, memberId),
    params: { actorId },
  });
}

function pendingUrl(organizationId: string) {
  return `/api/organizations/${encodeURIComponent(organizationId)}/pending-members`;
}

export function fetchPendingMembers(organizationId: string, actorId: string) {
  return backendRequest({
    method: HttpMethod.Get,
    url: pendingUrl(organizationId),
    params: { actorId },
  });
}

export function removePendingMember(
  organizationId: string,
  pendingId: string,
  actorId: string,
) {
  return backendRequest({
    method: HttpMethod.Delete,
    url: `${pendingUrl(organizationId)}/${encodeURIComponent(pendingId)}`,
    params: { actorId },
  });
}
