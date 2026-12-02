import type {
  SelfDeletionOptions,
  StartupDeletionResult,
} from "@/interfaces/self-deletion";
import type { UserDeletionResult } from "@/interfaces/user-deletion";
import { requireSuccess } from "@/lib/client/api";
import {
  backendHttp,
  endBackendSession,
  withToken,
} from "@/lib/client/backend-http";

// Deleting goes on the Firebase token, so the sign-in must be this tab's own; what may be deleted is also answered
// on the session cookie.

export async function getSelfDeletionOptions(idToken?: string) {
  return requireSuccess(
    await backendHttp.get<SelfDeletionOptions>(
      "/api/me/deletion",
      withToken(idToken),
    ),
  );
}

/**
 * Deletes the signed-in person's account. The account is gone, so its session goes now too, even if the browser
 * never gets to sign out.
 */
export async function deleteOwnAccount(confirmation: string, idToken: string) {
  const result = requireSuccess(
    await backendHttp.post<UserDeletionResult>(
      "/api/me/delete",
      { confirmation },
      withToken(idToken),
    ),
  );
  await endBackendSession();
  return result;
}

/** The founder deletes their startup; no id travels, the backend deletes only the startup they founded. */
export async function deleteOwnStartup(confirmName: string, idToken: string) {
  return requireSuccess(
    await backendHttp.post<StartupDeletionResult>(
      "/api/me/startup/delete",
      { confirmName },
      withToken(idToken),
    ),
  );
}
