"use client";

import { useQueryClient } from "@tanstack/react-query";

import { useAppSession } from "@/components/providers/session-provider";
import { useMentorPage, useStartupContext } from "@/hooks/use-mentor-pages";
import { mentorshipRequestsQueryKey } from "@/hooks/use-mentorship-requests";
import { UserRole } from "@/interfaces/session";
import { NO_STARTUP } from "@/lib/client/startup-context";

/** What the mentee's "Görüşme planla" needs: the mentor and their free times, and the mentee's startup. */
export function usePlanWithMentor(mentorId: string, onDone: () => void) {
  const queryClient = useQueryClient();
  const session = useAppSession();
  const { isError, isLoading, page, slots } = useMentorPage(mentorId);
  const startup = useStartupContext(session?.organizationId);
  return {
    isLoading: isLoading || startup.isLoading,
    isError,
    // A profile the mentee may only look at takes no request.
    mentor: page && !page.viewOnlyPrograms ? page.mentor : null,
    slots,
    startup: startup.startup ?? NO_STARTUP,
    onSent: () => {
      void queryClient.invalidateQueries({
        queryKey: mentorshipRequestsQueryKey(UserRole.Mentee),
      });
      onDone();
    },
  };
}
