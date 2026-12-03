"use client";

import { useQuery } from "@tanstack/react-query";

import type { DocumentKind } from "@/interfaces/startup-document";
import { listDocuments } from "@/lib/client/documents";
import { currentIdToken } from "@/lib/firebase/auth";

/**
 * What the person has already stored, keyed by document kind: the tab's Firebase user, or the session's person in
 * a second tab, which has none. A brand-new signup has none yet; a resumed one (after a
 * reload dropped the in-memory File objects) may already have some.
 */
export const STORED_DOCUMENTS_QUERY_KEY = ["signup-stored-documents"] as const;

export function useStoredDocuments() {
  const query = useQuery({
    queryKey: STORED_DOCUMENTS_QUERY_KEY,
    queryFn: async () => {
      const idToken = await currentIdToken();
      return listDocuments(idToken ?? undefined);
    },
  });

  function byKind(kind: DocumentKind) {
    return query.data?.find((document) => document.kind === kind) ?? null;
  }

  return { byKind, isLoading: query.isLoading };
}
