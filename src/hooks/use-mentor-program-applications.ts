"use client";

import { useQuery } from "@tanstack/react-query";

import { getMentorProgramApplications } from "@/lib/client/mentor-programs";
import { currentIdToken } from "@/lib/firebase/auth";

export const MENTOR_PROGRAM_APPLICATIONS_QUERY_KEY = [
  "mentor-program-applications",
] as const;

/** A waiting mentor has no session yet, so the Firebase token is sent, as during onboarding. */
export function useMentorProgramApplications() {
  const query = useQuery({
    queryKey: MENTOR_PROGRAM_APPLICATIONS_QUERY_KEY,
    queryFn: async () => {
      const idToken = await currentIdToken();
      // An empty list would read as "no applications"; without a token the read failed.
      if (!idToken) throw new Error("No Firebase sign-in");
      return getMentorProgramApplications(idToken);
    },
    staleTime: 0,
  });

  return {
    applications: query.data ?? [],
    isLoading: query.isLoading,
    // A failed refetch keeps the list already shown.
    isError: query.isError && query.data === undefined,
  };
}
