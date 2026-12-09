"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { useMeetings, useUpdateMeeting } from "@/hooks/use-meetings";
import { RATED_MEETINGS_QUERY_KEY } from "@/hooks/use-meetings-awaiting-feedback";
import { useMentorshipRequests } from "@/hooks/use-mentorship-requests";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import { UserRole } from "@/interfaces/session";
import { ToastTone } from "@/interfaces/toast";
import { getMeetingFeedback, postMeetingFeedback } from "@/lib/client/meetings";
import {
  MEETING_FEEDBACK_BENEFITS,
  MEETING_FEEDBACK_QUESTIONS,
} from "@/lib/const";
import { meetingProgramName } from "@/lib/meeting-context";
import { hasMeetingStarted } from "@/lib/mentorship-workspace";
import { useToast } from "@/stores/toast-store";

function chooseMeeting(meetings: MeetingItem[], requestedId: string | null) {
  if (requestedId) {
    const requested = meetings.find((meeting) => meeting.id === requestedId);
    if (requested) return requested;
  }
  return (
    meetings.find((meeting) => meeting.status === MeetingStatus.Scheduled) ??
    meetings[0] ??
    null
  );
}

const KNOWN_FEEDBACK_BENEFITS = new Set<string>(MEETING_FEEDBACK_BENEFITS);

function splitFeedbackBenefits(benefits: string[]) {
  const selected = benefits.filter((benefit) =>
    KNOWN_FEEDBACK_BENEFITS.has(benefit),
  );
  const nextMeetingNote = benefits
    .filter((benefit) => !KNOWN_FEEDBACK_BENEFITS.has(benefit))
    .join("\n");
  return { nextMeetingNote, selected };
}

// setTimeout fires at once for a delay beyond this (about 24.8 days); a longer wait is taken in steps.
const MAX_TIMEOUT_MS = 2_147_483_647;

/** Whether the meeting has started, rechecked once at its start time so the page needs no reload. */
function useHasStarted(meeting: MeetingItem | null) {
  const [now, setNow] = useState(() => new Date());
  const waitMs = meeting
    ? new Date(meeting.scheduledAt).getTime() - now.getTime()
    : Number.NaN;

  useEffect(() => {
    if (!(waitMs > 0)) return;
    const timer = setTimeout(
      () => {
        setNow(new Date());
      },
      Math.min(waitMs, MAX_TIMEOUT_MS),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [waitMs]);

  return meeting !== null && hasMeetingStarted(meeting, now);
}

export function useMeetingLifecycle() {
  const t = useTranslations("meetingPages.summary");
  const { showToast } = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const meetingsQuery = useMeetings();
  const meeting = useMemo(
    () => chooseMeeting(meetingsQuery.data ?? [], params.get("id")),
    [meetingsQuery.data, params],
  );
  const updateMutation = useUpdateMeeting(meeting?.id);
  // Ticks only until the start, so the complete button turns on at the start time without a reload.
  const canComplete = useHasStarted(meeting);
  const [draft, setDraft] = useState(() => ({
    meetingId: meeting?.id ?? "",
    notes: meeting?.notes ?? "",
    outcomes: meeting?.outcomes ?? "",
  }));

  if (meeting && draft.meetingId !== meeting.id) {
    setDraft({
      meetingId: meeting.id,
      notes: meeting.notes ?? "",
      outcomes: meeting.outcomes ?? "",
    });
  }

  function meetingHref(path: string) {
    return meeting ? `${path}?id=${encodeURIComponent(meeting.id)}` : path;
  }

  async function saveNotes() {
    if (!meeting) return;
    try {
      await updateMutation.mutateAsync({
        notes: draft.notes,
        outcomes: draft.outcomes,
      });
      showToast({ message: t("notesSaved"), tone: ToastTone.Success });
      router.push(meetingHref("/meetings/research/summary"));
    } catch {
      showToast({ message: t("notesFailed"), tone: ToastTone.Error });
    }
  }

  async function completeMeeting() {
    if (!meeting || !canComplete) return;
    try {
      await updateMutation.mutateAsync({
        notes: draft.notes,
        outcomes: draft.outcomes,
        status: MeetingStatus.Completed,
      });
      showToast({ message: t("completed"), tone: ToastTone.Success });
      router.push(meetingHref("/meetings/research/feedback"));
    } catch {
      showToast({ message: t("completeFailed"), tone: ToastTone.Error });
    }
  }

  return {
    canComplete,
    completeMeeting,
    error: meetingsQuery.error ?? updateMutation.error,
    isLoading: meetingsQuery.isLoading,
    isSaving: updateMutation.isPending,
    meeting,
    meetingHref,
    notes: draft.notes,
    outcomes: draft.outcomes,
    saveNotes,
    setNotes: (notes: string) => setDraft((current) => ({ ...current, notes })),
    setOutcomes: (outcomes: string) =>
      setDraft((current) => ({ ...current, outcomes })),
  };
}

/** The program the team's meeting belongs to, for the team's own meeting pages. */
export function useMeetingProgramName(meeting: MeetingItem | null) {
  const requests = useMentorshipRequests(UserRole.Mentee);
  return meeting ? meetingProgramName(meeting, requests.data) : undefined;
}

export function useMeetingFeedback(meetingId: string | null) {
  const t = useTranslations("meetingPages.feedback");
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [draftRatings, setDraftRatings] = useState<number[]>(() =>
    MEETING_FEEDBACK_QUESTIONS.map(() => 0),
  );
  const [draftBenefits, setDraftBenefits] = useState<Set<string>>(
    () => new Set(),
  );
  const [draftNote, setDraftNote] = useState("");
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const existingFeedbackQuery = useQuery({
    queryKey: ["meeting-feedback", meetingId],
    queryFn: () => getMeetingFeedback(meetingId!),
    enabled: Boolean(meetingId),
  });

  const existing = existingFeedbackQuery.data;
  const existingView = useMemo(() => {
    if (!existing) return null;
    const { nextMeetingNote, selected } = splitFeedbackBenefits(
      existing.benefits,
    );
    return {
      nextMeetingNote,
      ratings: MEETING_FEEDBACK_QUESTIONS.map(
        (_, index) => existing.ratings[index] ?? 0,
      ),
      selectedBenefits: new Set(selected),
    };
  }, [existing]);

  const hasExistingFeedback = Boolean(existing);
  const locked = hasExistingFeedback || justSubmitted;
  const ratings = existingView?.ratings ?? draftRatings;
  const selectedBenefits = existingView?.selectedBenefits ?? draftBenefits;
  const nextMeetingNote = existingView?.nextMeetingNote ?? draftNote;

  function rate(questionIndex: number, value: number) {
    if (locked) return;
    setDraftRatings((current) =>
      current.map((rating, index) =>
        index === questionIndex ? value : rating,
      ),
    );
  }

  function toggleBenefit(benefit: string) {
    if (locked) return;
    setDraftBenefits((current) => {
      const next = new Set(current);
      if (next.has(benefit)) next.delete(benefit);
      else next.add(benefit);
      return next;
    });
  }

  const canSubmit =
    !locked && ratings.every((rating) => rating > 0) && !submitting;

  async function submit() {
    if (!canSubmit) return;
    if (!meetingId) {
      setSubmitError(t("noMeeting"));
      return;
    }
    setSubmitError("");
    setSubmitting(true);
    try {
      const benefits = [...selectedBenefits];
      const note = nextMeetingNote.trim();
      if (note) benefits.push(note);
      await postMeetingFeedback(meetingId, {
        ratings,
        benefits,
      });
      setJustSubmitted(true);
      await queryClient.invalidateQueries({
        queryKey: ["meeting-feedback", meetingId],
      });
      await queryClient.invalidateQueries({
        queryKey: RATED_MEETINGS_QUERY_KEY,
      });
      showToast({ message: t("sentToast"), tone: ToastTone.Success });
    } catch {
      setSubmitError(t("saveFailed"));
      showToast({
        message: t("saveFailed"),
        tone: ToastTone.Error,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return {
    canSubmit,
    isFeedbackLoading: existingFeedbackQuery.isLoading,
    nextMeetingNote,
    rate,
    ratings,
    readOnly: hasExistingFeedback,
    selectedBenefits,
    setNextMeetingNote: (value: string) => {
      if (locked) return;
      setDraftNote(value);
    },
    submit,
    submitError,
    submitted: justSubmitted,
    submitting,
    toggleBenefit,
  };
}
