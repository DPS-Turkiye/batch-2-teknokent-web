import type { PersonPublicProfile } from "@/interfaces/person-public-profile";
import { requireSuccess } from "@/lib/client/api";
import { httpClient } from "@/lib/http-client";

export async function getPersonPublicProfile(userId: string) {
  return requireSuccess(
    await httpClient.get<PersonPublicProfile>(
      `/api/users/${encodeURIComponent(userId)}/public-profile`,
    ),
  );
}
