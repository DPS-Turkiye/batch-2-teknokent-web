"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { MEETINGS_QUERY_KEY, useMeetings } from "@/hooks/use-meetings";
import { RATED_MEETINGS_QUERY_KEY } from "@/hooks/use-meetings-awaiting-feedback";
import { useMentorshipRequests } from "@/hooks/use-mentorship-requests";
import { UserRole } from "@/interfaces/session";
import {
  clearMeetingNoShow,
  finishMeetingRecording,
  getMeetingFeedback,
  markMeetingNoShow,
  postMeetingFeedback,
  setMeetingHeld,
} from "@/lib/client/meetings";
import { meetingProgramName } from "@/lib/meeting-context";
import {
  answeredQuestionCount,
  evaluationMeetingMeta,
  evaluationPayload,
  isEvaluationComplete,
  isRecordingToFinish,
  type MentorEvaluationAnswers,
} from "@/lib/mentor-evaluation";
import { initials } from "@/lib/utils";
import type { OutcomeClarity } from "@/types/mentor-evaluation";

export const meetingFeedbackQueryKey = (meetingId: string) =>
  ["meeting-feedback", meetingId] as const;

/** The mentor's three-question evaluation of one held meeting. */
export function useMentorMeetingEvaluation(meetingId: string) {
  const t = useTranslations("mentorEvaluation");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const meetingsQuery = useMeetings();
  const requestsQuery = useMentorshipRequests(UserRole.Mentor);
  const feedbackQuery = useQuery({
    queryKey: meetingFeedbackQueryKey(meetingId),
    queryFn: () => getMeetingFeedback(meetingId),
    enabled: Boolean(meetingId),
  });
  const [answers, setAnswers] = useState<MentorEvaluationAnswers>({
    preparedness: null,
    qualities: [],
    clarity: null,
    note: "",
  });

  const submit = useMutation({
    mutationFn: () =>
      postMeetingFeedback(meetingId, evaluationPayload(answers)),
    onSuccess: () => {
      // The mentor home lists the meetings still waiting for an evaluation; mark this one rated in the cached
      // answers now, so going back home does not show it again while the list is re-read.
      queryClient.setQueriesData<string[]>(
        { queryKey: RATED_MEETINGS_QUERY_KEY },
        (rated) =>
          rated && !rated.includes(meetingId) ? [...rated, meetingId] : rated,
      );
      return Promise.all([
        queryClient.invalidateQueries({
          queryKey: meetingFeedbackQueryKey(meetingId),
        }),
        queryClient.invalidateQueries({ queryKey: RATED_MEETINGS_QUERY_KEY }),
      ]);
    },
  });

  const heldMutation = useMutation({
    mutationFn: (value: boolean) => setMeetingHeld(meetingId, value),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY }),
  });

  const [noShowOpen, setNoShowOpen] = useState(false);
  const [noShowNote, setNoShowNote] = useState("");
  const noShowMutation = useMutation({
    mutationFn: (missed: boolean) =>
      missed
        ? markMeetingNoShow(meetingId, noShowNote.trim())
        : clearMeetingNoShow(meetingId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
      setNoShowOpen(false);
      setNoShowNote("");
    },
  });

  const meeting = meetingsQuery.data?.find((item) => item.id === meetingId);

  // Once per visit and in the background: the evaluation does not wait for it, and the watchdog ends a recording
  // this call could not.
  const finishRecording = useMutation({
    mutationFn: () => finishMeetingRecording(meetingId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY }),
  });
  const { mutate: finish } = finishRecording;
  // A failure stays silent on purpose: the evaluation goes on and the watchdog ends the recording later.
  const finishAskedFor = useRef<string | null>(null);
  useEffect(() => {
    if (
      finishAskedFor.current === meetingId ||
      !meeting ||
      !isRecordingToFinish(meeting, new Date())
    ) {
      return;
    }
    finishAskedFor.current = meetingId;
    finish();
  }, [finish, meeting, meetingId]);
  const request = meeting?.mentorshipRequestId
    ? requestsQuery.data?.find(
        (item) => item.id === meeting.mentorshipRequestId,
      )
    : undefined;
  const startupName =
    meeting?.organizationName ?? request?.organizationName ?? "";

  return {
    answers,
    answered: answeredQuestionCount(answers),
    canSubmit: isEvaluationComplete(answers) && !submit.isPending,
    error: submit.error,
    held: Boolean(meeting?.heldConfirmedAt),
    heldError: heldMutation.error,
    isSavingHeld: heldMutation.isPending,
    noShow: Boolean(meeting?.noShowAt),
    noShowError: noShowMutation.error,
    noShowNote,
    noShowOpen,
    isSavingNoShow: noShowMutation.isPending,
    openNoShow: () => setNoShowOpen(true),
    closeNoShow: () => {
      setNoShowOpen(false);
      setNoShowNote("");
      noShowMutation.reset();
    },
    setNoShowNote,
    confirmNoShow: () => {
      heldMutation.reset();
      noShowMutation.mutate(true);
    },
    undoNoShow: () => noShowMutation.mutate(false),
    confirmHeld: () => heldMutation.mutate(true),
    undoHeld: () => heldMutation.mutate(false),
    isLoading: meetingsQuery.isLoading || feedbackQuery.isLoading,
    isSubmitting: submit.isPending,
    isSent: Boolean(feedbackQuery.data) || submit.isSuccess,
    meeting,
    meta: meeting
      ? evaluationMeetingMeta(meeting, request, {
          minutes: (count) => t("minutes", { count }),
          locale,
        })
      : "",
    programName: meeting
      ? meetingProgramName(meeting, requestsQuery.data)
      : undefined,
    startupInitials: initials(startupName),
    startupName,
    setClarity: (clarity: OutcomeClarity) =>
      setAnswers((current) => ({ ...current, clarity })),
    setNote: (note: string) => setAnswers((current) => ({ ...current, note })),
    setPreparedness: (preparedness: number) =>
      setAnswers((current) => ({ ...current, preparedness })),
    submit: () => {
      if (isEvaluationComplete(answers)) submit.mutate();
    },
    toggleQuality: (quality: string) =>
      setAnswers((current) => ({
        ...current,
        qualities: current.qualities.includes(quality)
          ? current.qualities.filter((item) => item !== quality)
          : [...current.qualities, quality],
      })),
  };
}
