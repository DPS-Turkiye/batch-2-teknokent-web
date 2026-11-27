import "server-only";

import type { PersonPublicProfile } from "@/interfaces/person-public-profile";
import type { UserProfile, UserProfileInput } from "@/interfaces/user-profile";
import { HttpMethod } from "@/lib/http-method";
import { backendRequest } from "@/lib/server/backend-client";

/** The backend answers 404 unless `actorId` is the person, an admin, or related to them (not as their mentor). */
export function fetchUserProfile(
  userId: string,
  actorId: string,
  idToken?: string,
) {
  return backendRequest<UserProfile>(
    {
      method: HttpMethod.Get,
      url: `/api/users/${encodeURIComponent(userId)}/profile`,
      params: { actorId },
    },
    idToken ? { idToken } : undefined,
  );
}

export function updateUserProfile(
  userId: string,
  profile: UserProfileInput,
  idToken?: string,
) {
  return backendRequest<UserProfile>(
    {
      method: HttpMethod.Put,
      url: `/api/users/${encodeURIComponent(userId)}/profile`,
      // The backend authorizes on actorId and refuses anything but self.
      data: { actorId: userId, ...profile },
    },
    idToken ? { idToken } : undefined,
  );
}

/** What a profile picture opens; 404 unless `actorId` is the person, an admin, or related to them. */
export function fetchPersonPublicProfile(userId: string, actorId: string) {
  return backendRequest<PersonPublicProfile>({
    method: HttpMethod.Get,
    url: `/api/users/${encodeURIComponent(userId)}/public-profile`,
    params: { actorId },
  });
}
