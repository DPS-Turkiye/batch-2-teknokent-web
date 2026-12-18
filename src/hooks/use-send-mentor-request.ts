"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { MENTOR_PAGE_QUERY_KEY } from "@/hooks/use-mentor-pages";
import { MENTORS_QUERY_KEY } from "@/hooks/use-mentors";
import { MentorRequestBlock } from "@/interfaces/mentor";
import {
  MentorshipRequestSubmissionError,
  submitMentorshipRequest,
  type MentorshipRequestSubmission,
} from "@/lib/mentorship-requests";

/** Sends a mentee's request, and tells a mentor who no longer takes one apart from any other failure. */
export function useSendMentorRequest(onSent: (requestId: string) => void) {
  const t = useTranslations("mentorRequestDialog");
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [block, setBlock] = useState<MentorRequestBlock | null>(null);
  const mutation = useMutation({
    mutationFn: (submission: MentorshipRequestSubmission) =>
      submitMentorshipRequest(submission),
    onSuccess: (saved) => onSent(saved.id),
    onError: (caught) => {
      const reason =
        caught instanceof MentorshipRequestSubmissionError
          ? caught.block
          : null;
      if (!reason) {
        setError(caught.message || t("sendFailed"));
        return;
      }
      // A full week or month refuses the times, not the mentor: the form stays open to pick others.
      if (reason === MentorRequestBlock.MeetingCap) {
        setError(t("meetingCapFull"));
      } else {
        setBlock(reason);
      }
      // The lists and times were read before the mentor stopped taking requests or filled up.
      void queryClient.invalidateQueries({ queryKey: MENTORS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: MENTOR_PAGE_QUERY_KEY });
    },
  });

  return {
    block,
    error,
    // It stays on after a success too: the page is on its way to the next screen.
    isSubmitting: mutation.isPending || mutation.isSuccess,
    send: (submission: MentorshipRequestSubmission) => {
      setError("");
      mutation.mutate(submission);
    },
    setError,
  };
}
