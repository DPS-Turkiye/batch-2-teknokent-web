"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";

import type { AppSession } from "@/interfaces/session";
import { reloadPage } from "@/lib/assign-location";
import { createSession, refreshSession } from "@/lib/client/auth";
import {
  dropLoginOfAnotherPerson,
  readSession,
  signOut,
  signOutOfThisTab,
} from "@/lib/client/session";
import { onFirebaseAccountChange } from "@/lib/firebase/auth";
import { isPublicPath, loginPathFor } from "@/lib/public-paths";
import {
  noteAccountSwitch,
  subscribeToSessionSignals,
  takeAccountSwitchNote,
} from "@/lib/session-signals";
import { useToast } from "@/stores/toast-store";

type SessionContextValue = {
  isLoading: boolean;
  login: (idToken: string, rememberMe?: boolean) => Promise<AppSession>;
  logout: () => Promise<void>;
  /** Re-reads the account's permissions into the session; null when that isn't possible. */
  refresh: () => Promise<AppSession | null>;
  session: AppSession | null;
};

const SessionContext = createContext<SessionContextValue | null>(null);
export const SESSION_QUERY_KEY = ["session"] as const;

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const sessionQuery = useQuery({
    queryKey: SESSION_QUERY_KEY,
    // Only "no session" is null; anything else throws, so a hiccup never bounces a signed-in person to login.
    queryFn: async () => {
      const shown = queryClient.getQueryData<AppSession | null>(
        SESSION_QUERY_KEY,
      );
      const read = await readSession();
      // Before the page gets the session: a login of someone else's left in this tab would act as them. Public
      // pages keep it, as it may be a sign-up or an application in progress.
      const dropped =
        read !== null &&
        !isPublicPath(window.location.pathname) &&
        (await dropLoginOfAnotherPerson(read));
      // Someone else signed in from another tab: nothing cached or on screen may be shown as theirs. The page
      // after the reload says which account the tab now shows.
      if (shown && read && shown.userId !== read.userId) {
        noteAccountSwitch({ afterReload: true });
        queryClient.clear();
        reloadPage();
      } else if (dropped && !shown) {
        // Opened on someone else's login (a restored tab, a sign-out it missed): it shows the session's person.
        noteAccountSwitch({ afterReload: false });
      }
      return read;
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const loginMutation = useMutation({
    mutationFn: ({
      idToken,
      rememberMe,
    }: {
      idToken: string;
      rememberMe?: boolean | undefined;
    }) => createSession(idToken, rememberMe ?? false),
    onSuccess: (session) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, session);
    },
  });
  // A page already open keeps rendering after the session ends elsewhere (a
  // logout in another tab, an expired cookie), so the next check sends it on.
  const pathname = usePathname();
  const router = useRouter();
  const signedOut = sessionQuery.isSuccess && sessionQuery.data === null;
  const leaving = signedOut && !isPublicPath(pathname);
  useEffect(() => {
    if (leaving) router.replace(loginPathFor(pathname));
  }, [leaving, pathname, router]);

  // A public page leaves a login alone (see the session read), so arriving from one on a page that needs a
  // session checks it again.
  const onPublicPage = isPublicPath(pathname);
  const wasOnPublicPage = useRef(onPublicPage);
  useEffect(() => {
    if (wasOnPublicPage.current && !onPublicPage) {
      void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    }
    wasOnPublicPage.current = onPublicPage;
  }, [onPublicPage, queryClient]);

  const t = useTranslations("accountMenu");
  const { showToast } = useToast();
  const shownName = sessionQuery.data?.fullName;
  useEffect(() => {
    if (shownName && takeAccountSwitchNote()) {
      showToast({ message: t("switched", { name: shownName }) });
    }
  }, [shownName, showToast, t]);

  const refreshMutation = useMutation({
    mutationFn: refreshSession,
    onSuccess: (session) => {
      if (session) queryClient.setQueryData(SESSION_QUERY_KEY, session);
    },
  });

  const logoutMutation = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
      queryClient.clear();
    },
  });

  // A sign-out in another tab signs this one out too; a sign-in there, or another account taking over the shared
  // Firebase login, has the session read again (the read reloads the page when it is someone else's now).
  useEffect(() => {
    const readAgain = () =>
      void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    const stopSignals = subscribeToSessionSignals({
      onSignedOut: () => {
        void signOutOfThisTab();
        queryClient.setQueryData(SESSION_QUERY_KEY, null);
        queryClient.clear();
      },
      onSignedIn: readAgain,
    });
    const stopAccountWatch = onFirebaseAccountChange(readAgain);
    return () => {
      stopSignals();
      stopAccountWatch();
    };
  }, [queryClient]);

  return (
    <SessionContext.Provider
      value={{
        isLoading: sessionQuery.isLoading,
        login: (idToken, rememberMe) =>
          loginMutation.mutateAsync({ idToken, rememberMe }),
        logout: logoutMutation.mutateAsync,
        refresh: () => refreshMutation.mutateAsync().catch(() => null),
        session: sessionQuery.data ?? null,
      }}
    >
      {leaving ? null : children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used within SessionProvider.");
  }
  return context;
}

export function useAppSession() {
  return useSession().session;
}
