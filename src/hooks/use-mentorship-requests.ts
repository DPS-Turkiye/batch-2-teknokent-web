"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { MEETINGS_QUERY_KEY } from "@/hooks/use-meetings";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { DocumentKind } from "@/interfaces/startup-document";
import { ToastTone } from "@/interfaces/toast";
import { uploadDocument } from "@/lib/client/documents";
import {
  acceptProposedMentorSlot,
  decideMentorRequest,
  getAlternativeMentors,
  getMentorAvailability,
  getMentorRequest,
  getMentorRequests,
  markMentorRequestRead,
  postMentorMessage,
  replyToMentorRequest,
  scheduleMeeting,
  withdrawMentorRequest,
  type ChatMessage,
  type ReplyMessage,
} from "@/lib/client/mentor-requests";
import {
  mentorshipUnreadCount,
  sharedFileMessage,
  type MentorshipThread,
  type MessagingRole,
} from "@/lib/mentorship-messages";
import { useToast } from "@/stores/toast-store";

export const mentorshipRequestsQueryKey = (
  role: UserRole.Mentee | UserRole.Mentor,
) => ["mentorship-requests", role] as const;

export function useMentorshipRequests(
  role: UserRole.Mentee | UserRole.Mentor = UserRole.Mentee,
) {
  return useQuery({
    queryKey: mentorshipRequestsQueryKey(role),
    queryFn: () => getMentorRequests(role),
  });
}

export function useMentorshipRequest(id: string | null) {
  return useQuery({
    queryKey: ["mentorship-request", id],
    queryFn: () => getMentorRequest(id!),
    enabled: Boolean(id),
  });
}

export function useMentorAvailability(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["mentor-availability", id],
    queryFn: () => getMentorAvailability(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function useAlternativeMentors(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["alternative-mentors", id],
    queryFn: () => getAlternativeMentors(id!),
    enabled: Boolean(id) && enabled,
  });
}

// The chat travels with the message: a send held back (offline, say) must not follow the viewer to another chat.
function useReplyToMentorRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reply: ReplyMessage) => replyToMentorRequest(reply),
    onSuccess: (request) => {
      queryClient.setQueryData(["mentorship-request", request.id], request);
      return queryClient.invalidateQueries({
        queryKey: mentorshipRequestsQueryKey(UserRole.Mentee),
      });
    },
  });
}

function usePostMentorMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (message: ChatMessage) => postMentorMessage(message),
    onSuccess: (request) => {
      queryClient.setQueryData(["mentorship-request", request.id], request);
      return queryClient.invalidateQueries({
        queryKey: mentorshipRequestsQueryKey(UserRole.Mentor),
      });
    },
  });
}

/**
 * Marks the chat the viewer has on screen as read, on each of its requests, which clears its badge everywhere and
 * keeps the unread-message mail from going out. Pass null while no chat is on screen.
 */
export function useMarkChatRead(
  thread: MentorshipThread | null,
  role: MessagingRole,
) {
  const queryClient = useQueryClient();
  const { mutate: markRead } = useMutation({
    mutationFn: (ids: string[]) =>
      Promise.all(ids.map((id) => markMentorRequestRead(id))),
    onSuccess: (updated) => {
      for (const request of updated) {
        queryClient.setQueryData(["mentorship-request", request.id], request);
      }
    },
    // Also when one of them failed: the others were still marked.
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: mentorshipRequestsQueryKey(role),
      }),
  });
  const unreadCount = thread?.unreadCount ?? 0;
  const unreadIds = (thread?.requests ?? [])
    .filter((request) => mentorshipUnreadCount(request, role) > 0)
    .map((request) => request.id)
    .join(" ");
  useEffect(() => {
    if (unreadIds) markRead(unreadIds.split(" "));
  }, [unreadIds, unreadCount, markRead]);
}

export function useWithdrawMentorRequest(id: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => withdrawMentorRequest(id!),
    onSuccess: (request) => {
      queryClient.setQueryData(["mentorship-request", id], request);
      return queryClient.invalidateQueries({
        queryKey: mentorshipRequestsQueryKey(UserRole.Mentee),
      });
    },
  });
}

export function useScheduleMeeting(id: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slotId: string) => scheduleMeeting({ id: id!, slotId }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["mentor-availability", id],
        }),
        queryClient.invalidateQueries({
          queryKey: mentorshipRequestsQueryKey(UserRole.Mentee),
        }),
      ]),
  });
}

/** What is being typed in each chat, so a draft never moves to another one. */
function useDrafts(id: string | null) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const setDraftOf = (chat: string | null, text: string) => {
    if (chat) setDrafts((current) => ({ ...current, [chat]: text }));
  };
  return {
    draft: (id && drafts[id]) ?? "",
    setDraft: (text: string) => setDraftOf(id, text),
    // The chat it was sent from, which may no longer be the open one.
    clearDraft: () => setDraftOf(id, ""),
  };
}

/** The mentee's message on a request, or their answer to the question the mentor asked about it. */
export function useReplyForm(
  id: string | null,
  answersQuestion: boolean,
  draftKey: string | null = id,
) {
  const replyMutation = useReplyToMentorRequest();
  const { draft: reply, setDraft: setReply, clearDraft } = useDrafts(draftKey);

  const sendReply = async () => {
    if (!id || !reply.trim()) return;
    await replyMutation.mutateAsync({
      id,
      message: reply.trim(),
      answersQuestion,
    });
    clearDraft();
  };

  return {
    reply,
    setReply,
    sendReply,
    isSending: replyMutation.isPending,
    error: replyMutation.error,
  };
}

export function useMentorMessageForm(
  id: string | null,
  draftKey: string | null = id,
) {
  const postMessageMutation = usePostMentorMessage();
  const {
    draft: message,
    setDraft: setMessage,
    clearDraft,
  } = useDrafts(draftKey);

  const sendMessage = async () => {
    if (!id || !message.trim()) return;
    await postMessageMutation.mutateAsync({ id, message: message.trim() });
    clearDraft();
  };

  return {
    message,
    setMessage,
    sendMessage,
    isSending: postMessageMutation.isPending,
    error: postMessageMutation.error,
  };
}

export function useRequestFileUpload(
  id: string | null,
  role: UserRole.Mentee | UserRole.Mentor = UserRole.Mentee,
) {
  const t = useTranslations("sharedUi");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  return useMutation({
    // Starts, or fails, at once: held back while offline, the file would go to whichever chat is open later.
    networkMode: "always",
    mutationFn: async (file: File) => {
      const stored = await uploadDocument(file, DocumentKind.Other);
      const message = {
        id: id!,
        message: sharedFileMessage(stored.originalFilename),
        documentId: stored.id,
      };
      const request =
        role === UserRole.Mentor
          ? await postMentorMessage(message)
          : await replyToMentorRequest({ ...message, answersQuestion: false });
      return { request, stored };
    },
    onSuccess: ({ request }) => {
      queryClient.setQueryData(["mentorship-request", request.id], request);
      return queryClient.invalidateQueries({
        queryKey: mentorshipRequestsQueryKey(role),
      });
    },
    onError: (error) =>
      showToast({
        message: error instanceof Error ? error.message : t("fileSendFailed"),
        tone: ToastTone.Error,
      }),
  });
}

export function useSlotBooking(id: string | null) {
  const scheduleMutation = useScheduleMeeting(id);
  const [scheduledSlotId, setScheduledSlotId] = useState<string | null>(null);
  const [scheduledForId, setScheduledForId] = useState<string | null>(null);

  if (scheduledForId !== id) {
    setScheduledForId(id);
    setScheduledSlotId(null);
  }

  const bookSlot = async (slotId: string) => {
    await scheduleMutation.mutateAsync(slotId);
    setScheduledSlotId(slotId);
  };

  return {
    scheduledSlotId,
    bookSlot,
    isBooking: scheduleMutation.isPending,
    error: scheduleMutation.error,
  };
}

export function useMentorRequestDecision() {
  const queryClient = useQueryClient();
  return useMutation<
    MentorshipRequest,
    Error,
    Parameters<typeof decideMentorRequest>[0]
  >({
    mutationFn: decideMentorRequest,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: mentorshipRequestsQueryKey(UserRole.Mentor),
      }),
  });
}

export function useAcceptProposedSlot(id: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (selectedSlot: string) =>
      acceptProposedMentorSlot({ id: id!, selectedSlot }),
    onSuccess: (request) => {
      queryClient.setQueryData(["mentorship-request", id], request);
      return Promise.all([
        queryClient.invalidateQueries({
          queryKey: mentorshipRequestsQueryKey(UserRole.Mentee),
        }),
        queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY }),
      ]);
    },
  });
}
