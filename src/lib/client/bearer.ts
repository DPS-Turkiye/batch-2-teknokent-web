import { currentIdToken } from "@/lib/firebase/auth";

/**
 * The tab's own Firebase token when it has one, else no header: an e-mail sign-in is kept per tab, so a second tab
 * has none and its call goes out on the API's session cookie alone. Only for calls made with `backendHttp`.
 */
export async function optionalBearerHeader(): Promise<Record<string, string>> {
  const token = await currentIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
