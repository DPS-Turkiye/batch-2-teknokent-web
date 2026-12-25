"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useAppSession } from "@/components/providers/session-provider";
import { assistantShareQueryKey } from "@/hooks/use-meeting-notes";
import type { MeetingItem } from "@/interfaces/meeting";
import {
  RecordingConsentKind,
  type RecordingConsentAnswer,
} from "@/interfaces/recording-consent";
import { ToastTone } from "@/interfaces/toast";
import {
  answerRecordingConsent,
  getGivenRecordingConsents,
  getOpenRecordingConsents,
  getRecordingConsent,
} from "@/lib/client/recording-consent";
import { POLL_INTERVAL, polling } from "@/lib/poll";
import {
  consentSubject,
  openQuestionFor,
  questionToAsk,
  type ConsentSubject,
  type JoinedMeeting,
} from "@/lib/recording-consent";
import { RECORDING_NOTICE_PATH } from "@/lib/recording-notice";
import { errorMessage } from "@/lib/utils";
import {
  useAskRecordingConsent,
  useRecordingConsentStore,
} from "@/stores/recording-consent-store";
import { useToast } from "@/stores/toast-store";

export const RECORDING_CONSENT_QUERY_KEY = ["recording-consent"] as const;

/** One list shared by the prompt and every join link; empty while the backend's consent step is off. */
function useOpenRecordingConsents() {
  const session = useAppSession();
  return useQuery({
    queryKey: [...RECORDING_CONSENT_QUERY_KEY, "open"],
    queryFn: getOpenRecordingConsents,
    enabled: Boolean(session),
    ...polling(POLL_INTERVAL.background),
  });
}

/** Stores one step and says so, except for "coming after all", which the question on screen already shows. */
function useAnswer(meetingId: string) {
  const t = useTranslations("recordingConsent");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  return useMutation({
    mutationFn: (answer: RecordingConsentAnswer) =>
      answerRecordingConsent(meetingId, answer),
    onSuccess: async (_, { answer }) => {
      if (answer !== RecordingConsentKind.Pending) {
        showToast({ message: t("saved"), tone: ToastTone.Success });
      }
      void queryClient.invalidateQueries({
        queryKey: assistantShareQueryKey(meetingId),
      });
      await queryClient.invalidateQueries({
        queryKey: RECORDING_CONSENT_QUERY_KEY,
      });
    },
    onError: (error) => {
      showToast({
        message: errorMessage(error, t("failed")),
        tone: ToastTone.Error,
      });
      // It may have been refused because the meeting is over or was moved.
      void queryClient.invalidateQueries({
        queryKey: RECORDING_CONSENT_QUERY_KEY,
      });
    },
  });
}

/** Which question the app shows now: one the person opened, else the soonest one they have not answered. */
export function useRecordingConsentPrompt() {
  const [laterIds, setLaterIds] = useState<string[]>([]);
  const [onScreen, setOnScreen] = useState<string | null>(null);
  // The notice opens in a tab of its own, where the question would cover the text it asks about.
  const readsNotice = usePathname() === RECORDING_NOTICE_PATH;
  const open = useOpenRecordingConsents();
  const asked = useRecordingConsentStore((state) => state.asked);
  const { close } = useRecordingConsentStore((state) => state.actions);
  const own =
    asked || readsNotice
      ? null
      : questionToAsk(open.data ?? [], laterIds, onScreen);
  const ownId = own?.meetingId ?? null;
  if (ownId !== onScreen) setOnScreen(ownId);
  const subject = asked?.subject ?? own;
  const joinHref = asked?.joinHref ?? null;

  return {
    subject,
    joinHref,
    /** On the way into a meeting the dialog stays, with the link to it. */
    finish: () => {
      if (!joinHref) close();
    },
    /**
     * None of the open questions comes up by itself again on this visit, so "later" need not be said once per
     * meeting; the meetings' own screens and Join still ask.
     */
    putOff: () => {
      const waiting = [subject, ...(open.data ?? [])].flatMap(
        (item) => item?.meetingId ?? [],
      );
      setLaterIds((ids) => [...ids, ...waiting]);
      close();
    },
  };
}

/** Escape puts off this question only, not also the dialog or sheet it opened over. */
function useEscapeOnTop(onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close.current();
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);
}

export function useRecordingConsentDialog(
  { meetingId, guestsExpected: saidBefore = false }: ConsentSubject,
  onAnswered: () => void,
  onClose: () => void,
) {
  useEscapeOnTop(onClose);
  const [guestsExpected, setGuestsExpected] = useState(saidBefore);
  const [noticeRead, setNoticeRead] = useState(false);
  const [asksToReadNotice, setAsksToReadNotice] = useState(false);
  const answer = useAnswer(meetingId);
  const send = (kind: RecordingConsentKind, guests = guestsExpected) =>
    answer.mutate(
      { answer: kind, guestsExpected: guests, noticeRead },
      { onSuccess: onAnswered },
    );

  return {
    guestsExpected,
    setGuestsExpected,
    noticeRead,
    setNoticeRead: (read: boolean) => {
      setNoticeRead(read);
      setAsksToReadNotice(false);
    },
    /** They pressed yes without the tick; only a yes needs it. */
    asksToReadNotice,
    accept: () => {
      if (noticeRead) send(RecordingConsentKind.Accepted);
      else setAsksToReadNotice(true);
    },
    decline: () => send(RecordingConsentKind.Declined),
    notAttending: () => send(RecordingConsentKind.NotAttending, false),
    isSaving: answer.isPending,
    /** The meeting's state once the answer is stored. */
    saved: answer.data ?? null,
  };
}

/**
 * Asks before the person goes into the meeting, when they still have a question open for it. Someone who had said
 * they were not coming counts again from here on, so the assistant waits for their answer. False when there is
 * nothing to ask and the link may simply open.
 */
export function useConsentBeforeJoin(meeting: JoinedMeeting, href: string) {
  const open = useOpenRecordingConsents();
  const ask = useAskRecordingConsent();
  const question = openQuestionFor(open.data ?? [], meeting);
  const comeAfterAll = useAnswer(question?.meetingId ?? meeting.id);

  return () => {
    if (!question) return false;
    if (question.myAnswer === RecordingConsentKind.NotAttending) {
      comeAfterAll.mutate({
        answer: RecordingConsentKind.Pending,
        guestsExpected: false,
        noticeRead: false,
      });
    }
    ask(question, href);
    return true;
  };
}

/** Where a meeting's consent stands, on the meeting's own screens. */
export function useMeetingRecordingConsent(meeting: MeetingItem) {
  const ask = useAskRecordingConsent();
  const query = useQuery({
    queryKey: [...RECORDING_CONSENT_QUERY_KEY, meeting.id],
    queryFn: () => getRecordingConsent(meeting.id),
    enabled: Boolean(meeting.transcribeRequested),
    retry: false,
  });
  const consent = query.data;

  return {
    consent:
      consent && (consent.required || consent.canWithdraw) ? consent : null,
    change: () =>
      ask(consentSubject(meeting, consent?.myGuestsExpected ?? false)),
  };
}

/** Taking a yes back, with a question first: once the meeting has begun it cannot be undone. */
export function useWithdrawRecordingConsent(meetingId: string) {
  const [isConfirming, setIsConfirming] = useState(false);
  const answer = useAnswer(meetingId);
  return {
    isConfirming,
    start: () => setIsConfirming(true),
    cancel: () => setIsConfirming(false),
    confirm: () =>
      answer.mutate(
        {
          answer: RecordingConsentKind.Withdrawn,
          guestsExpected: false,
          noticeRead: false,
        },
        { onSuccess: () => setIsConfirming(false) },
      ),
    isSaving: answer.isPending,
  };
}

export function useGivenRecordingConsents() {
  const session = useAppSession();
  const query = useQuery({
    queryKey: [...RECORDING_CONSENT_QUERY_KEY, "given"],
    queryFn: getGivenRecordingConsents,
    enabled: Boolean(session),
  });
  return {
    meetings: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
  };
}
