"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { useAppSession } from "@/components/providers/session-provider";
import { MEETINGS_QUERY_KEY } from "@/hooks/use-meetings";
import { MENTOR_PAGE_QUERY_KEY } from "@/hooks/use-mentor-pages";
import { useNeedChoices } from "@/hooks/use-need-choices";
import type { MeetingItem } from "@/interfaces/meeting";
import type {
  InstantBookingPayload,
  MentorAvailabilitySlot,
  MentorProfile,
} from "@/interfaces/mentor";
import { UserRole } from "@/interfaces/session";
import { getMeetings } from "@/lib/client/meetings";
import { bookMentorSlot } from "@/lib/client/mentors";
import {
  instantBookingIssue,
  instantBookingPayload,
  isInstantBookable,
  upcomingInstantBooking,
  type InstantBookingDraft,
} from "@/lib/instant-booking";
import type { MentorRequestNeedTopicId } from "@/lib/mentor-request-need";

/**
 * A startup member's instant booking of a mentor's open time, for a mentor who turned it on and still takes the
 * startup: which times can be picked, the booking the startup already holds with them, and the booking form.
 */
export function useInstantBooking(mentor: MentorProfile, viewOnly: boolean) {
  const t = useTranslations("instantBooking");
  const queryClient = useQueryClient();
  const session = useAppSession();
  const choices = useNeedChoices();
  const isStartupMember =
    session?.role === UserRole.Mentee && Boolean(session.organizationId);
  const available =
    isStartupMember &&
    mentor.instantBooking === true &&
    !mentor.requestBlock &&
    !viewOnly;

  // The same list the startup's meetings pages read, so a booking made here shows there too.
  const meetings = useQuery({
    queryKey: MEETINGS_QUERY_KEY,
    queryFn: () => getMeetings(),
    enabled: available,
  });
  const [slot, setSlot] = useState<MentorAvailabilitySlot | null>(null);
  const [booked, setBooked] = useState<MeetingItem | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<InstantBookingDraft>({
    topicId: choices.defaultTopicId,
    otherSummary: "",
    note: "",
  });

  const book = useMutation({
    mutationFn: (payload: InstantBookingPayload) =>
      bookMentorSlot(mentor.id, payload),
    onSuccess: (meeting) => {
      setBooked(meeting);
      void queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: MENTOR_PAGE_QUERY_KEY });
    },
    onError: (caught) => {
      setError(caught.message || t("failed"));
      // Every refusal means what the page shows is out of date: the time went, the mentor closed, or the
      // startup booked from another tab.
      void queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: MENTOR_PAGE_QUERY_KEY });
    },
  });

  const now = new Date();
  const held = available
    ? upcomingInstantBooking(meetings.data ?? [], mentor.id, now)
    : null;
  const change = (next: Partial<InstantBookingDraft>) => {
    setError("");
    setDraft((current) => ({ ...current, ...next }));
  };

  return {
    available,
    held,
    topics: choices.topics,
    canPick: (candidate: MentorAvailabilitySlot) =>
      available && held === null && isInstantBookable(candidate, now),
    slot,
    booked,
    draft,
    noteLength: draft.note.trim().length,
    issue: instantBookingIssue(draft),
    error,
    isSubmitting: book.isPending,
    open: (candidate: MentorAvailabilitySlot) => {
      setError("");
      setBooked(null);
      setSlot(candidate);
    },
    close: () => {
      setSlot(null);
      setBooked(null);
      setError("");
    },
    setTopic: (topicId: MentorRequestNeedTopicId) => change({ topicId }),
    setOtherSummary: (otherSummary: string) => change({ otherSummary }),
    setNote: (note: string) => change({ note }),
    submit: () => {
      if (slot === null || book.isPending) return;
      const payload = instantBookingPayload(slot.id, draft);
      if (payload === null) return;
      setError("");
      book.mutate(payload);
    },
  };
}
