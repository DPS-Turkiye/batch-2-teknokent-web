import type { PersonPublicProfile } from "@/interfaces/person-public-profile";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

/** For the people they are related to; the backend answers 404 for anyone else. */
export async function getPersonPublicProfile(userId: string) {
  return requireSuccess(
    await backendHttp.get<PersonPublicProfile>(
      `/api/users/${encodeURIComponent(userId)}/public-profile`,
    ),
  );
}
