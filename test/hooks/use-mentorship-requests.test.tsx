import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  mentorshipRequestsQueryKey,
  useMarkChatRead,
  useMentorMessageForm,
  useReplyForm,
  useRequestFileUpload,
  useSlotBooking,
} from "@/hooks/use-mentorship-requests";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { DocumentKind } from "@/interfaces/startup-document";
import { ToastTone } from "@/interfaces/toast";
import { uploadDocument } from "@/lib/client/documents";
import {
  markMentorRequestRead,
  postMentorMessage,
  replyToMentorRequest,
  scheduleMeeting,
  type ScheduledMeeting,
} from "@/lib/client/mentor-requests";
import { chatMessage, chatThread } from "@test/fixtures/chat-threads";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";
import { mentorshipRequest } from "@test/fixtures/mentorship-requests";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/mentor-requests", () => ({
  markMentorRequestRead: vi.fn(),
  postMentorMessage: vi.fn(),
  replyToMentorRequest: vi.fn(),
  scheduleMeeting: vi.fn(),
}));

const showToast = vi.fn();

vi.mock("@/stores/toast-store", () => ({
  useToast: () => ({ showToast }),
}));

vi.mock("@/lib/client/documents", () => ({
  uploadDocument: vi.fn(),
}));

function scheduledMeeting(
  overrides: Partial<ScheduledMeeting> = {},
): ScheduledMeeting {
  return {
    id: "meeting-1",
    mentorshipRequestId: "request-1",
    scheduledAt: "2026-08-26T08:00:00.000Z",
    durationMinutes: 60,
    meetLink: null,
    status: "SCHEDULED",
    ...overrides,
  };
}

function wrapperFor(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe("useReplyForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps each chat's draft to itself, and clears the one that was sent", async () => {
    let finish: (request: MentorshipRequest) => void = () => undefined;
    vi.mocked(replyToMentorRequest).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const queryClient = createTestQueryClient();
    const { result, rerender } = renderHook(
      ({ id }) => useReplyForm(id, false),
      {
        wrapper: wrapperFor(queryClient),
        initialProps: { id: "request-1" },
      },
    );
    act(() => {
      result.current.setReply("Birinci konu");
    });

    rerender({ id: "request-2" });
    expect(result.current.reply).toBe("");
    act(() => {
      result.current.setReply("İkinci konu");
    });

    rerender({ id: "request-1" });
    let sending: Promise<void> = Promise.resolve();
    act(() => {
      sending = result.current.sendReply();
    });
    rerender({ id: "request-2" });
    await act(async () => {
      finish(mentorshipRequest({ id: "request-1" }));
      await sending;
    });

    expect(replyToMentorRequest).toHaveBeenCalledWith({
      id: "request-1",
      message: "Birinci konu",
      answersQuestion: false,
    });
    expect(result.current.reply).toBe("İkinci konu");
    expect(
      queryClient.getQueryData(["mentorship-request", "request-2"]),
    ).toBeUndefined();
    rerender({ id: "request-1" });
    expect(result.current.reply).toBe("");
  });

  it("does nothing when the reply is empty or whitespace", async () => {
    const { result } = renderHook(() => useReplyForm("request-1", true), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    act(() => {
      result.current.setReply("   ");
    });

    await act(async () => {
      await result.current.sendReply();
    });

    expect(replyToMentorRequest).not.toHaveBeenCalled();
  });

  it("sends the trimmed reply and clears the field on success", async () => {
    vi.mocked(replyToMentorRequest).mockResolvedValue(
      mentorshipRequest({ id: "request-1" }),
    );

    const { result } = renderHook(() => useReplyForm("request-1", true), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    act(() => {
      result.current.setReply("  Merhaba  ");
    });

    await act(async () => {
      await result.current.sendReply();
    });

    expect(replyToMentorRequest).toHaveBeenCalledWith({
      id: "request-1",
      message: "Merhaba",
      answersQuestion: true,
    });
    expect(result.current.reply).toBe("");
  });

  it("does not clear the field when sending fails", async () => {
    vi.mocked(replyToMentorRequest).mockRejectedValue(new Error("network"));

    const { result } = renderHook(() => useReplyForm("request-1", true), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    act(() => {
      result.current.setReply("Merhaba");
    });

    await act(async () => {
      await expect(result.current.sendReply()).rejects.toThrow();
    });

    expect(result.current.reply).toBe("Merhaba");
  });
});

describe("useSlotBooking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("marks a slot as scheduled after a successful booking", async () => {
    vi.mocked(scheduleMeeting).mockResolvedValue(scheduledMeeting());

    const { result } = renderHook(() => useSlotBooking("request-1"), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    expect(result.current.scheduledSlotId).toBeNull();

    await act(async () => {
      await result.current.bookSlot("slot-1");
    });

    expect(scheduleMeeting).toHaveBeenCalledWith({
      id: "request-1",
      slotId: "slot-1",
    });
    expect(result.current.scheduledSlotId).toBe("slot-1");
  });

  it("resets the scheduled slot when the request id changes", async () => {
    vi.mocked(scheduleMeeting).mockResolvedValue(scheduledMeeting());
    const queryClient = createTestQueryClient();

    const { result, rerender } = renderHook(
      ({ id }: { id: string | null }) => useSlotBooking(id),
      {
        wrapper: wrapperFor(queryClient),
        initialProps: { id: "request-1" },
      },
    );

    await act(async () => {
      await result.current.bookSlot("slot-1");
    });
    expect(result.current.scheduledSlotId).toBe("slot-1");

    rerender({ id: "request-2" });

    await waitFor(() => expect(result.current.scheduledSlotId).toBeNull());
  });
});

describe("useMentorMessageForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps each chat's draft to itself, and clears the one that was sent", async () => {
    let finish: (request: MentorshipRequest) => void = () => undefined;
    vi.mocked(postMentorMessage).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const queryClient = createTestQueryClient();
    const { result, rerender } = renderHook(
      ({ id }) => useMentorMessageForm(id),
      {
        wrapper: wrapperFor(queryClient),
        initialProps: { id: "request-1" },
      },
    );
    act(() => {
      result.current.setMessage("Birinci konu");
    });

    rerender({ id: "request-2" });
    expect(result.current.message).toBe("");
    act(() => {
      result.current.setMessage("İkinci konu");
    });

    rerender({ id: "request-1" });
    let sending: Promise<void> = Promise.resolve();
    act(() => {
      sending = result.current.sendMessage();
    });
    rerender({ id: "request-2" });
    await act(async () => {
      finish(mentorshipRequest({ id: "request-1" }));
      await sending;
    });

    expect(postMentorMessage).toHaveBeenCalledWith({
      id: "request-1",
      message: "Birinci konu",
    });
    expect(result.current.message).toBe("İkinci konu");
    expect(
      queryClient.getQueryData(["mentorship-request", "request-2"]),
    ).toBeUndefined();
    rerender({ id: "request-1" });
    expect(result.current.message).toBe("");
  });

  it("does nothing when the message is empty or whitespace", async () => {
    const { result } = renderHook(() => useMentorMessageForm("request-1"), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    act(() => {
      result.current.setMessage("   ");
    });

    await act(async () => {
      await result.current.sendMessage();
    });

    expect(postMentorMessage).not.toHaveBeenCalled();
  });

  it("sends the trimmed message and clears the field on success", async () => {
    vi.mocked(postMentorMessage).mockResolvedValue(
      mentorshipRequest({ id: "request-1" }),
    );

    const { result } = renderHook(() => useMentorMessageForm("request-1"), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    act(() => {
      result.current.setMessage("  Yarın uygun mu?  ");
    });

    await act(async () => {
      await result.current.sendMessage();
    });

    expect(postMentorMessage).toHaveBeenCalledWith({
      id: "request-1",
      message: "Yarın uygun mu?",
    });
    expect(result.current.message).toBe("");
  });

  it("does not clear the field when sending fails", async () => {
    vi.mocked(postMentorMessage).mockRejectedValue(new Error("network"));

    const { result } = renderHook(() => useMentorMessageForm("request-1"), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    act(() => {
      result.current.setMessage("Merhaba");
    });

    await act(async () => {
      await expect(result.current.sendMessage()).rejects.toThrow();
    });

    expect(result.current.message).toBe("Merhaba");
  });
});

describe("useMarkChatRead", () => {
  it("refreshes the list even when one of the requests could not be marked", async () => {
    const unread = (id: string) =>
      menteeRequestFixture({
        id,
        messages: [chatMessage(`${id}-m`, "2026-09-02T09:00:00Z")],
      });
    const thread = chatThread(UserRole.Mentee, unread("one"), unread("two"));
    vi.mocked(markMentorRequestRead).mockImplementation((id) =>
      id === "one"
        ? Promise.resolve(unread("one"))
        : Promise.reject(new Error("offline")),
    );
    const queryClient = createTestQueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    renderHook(() => useMarkChatRead(thread, UserRole.Mentee), {
      wrapper: wrapperFor(queryClient),
    });

    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({
        queryKey: mentorshipRequestsQueryKey(UserRole.Mentee),
      }),
    );
    expect(markMentorRequestRead).toHaveBeenCalledTimes(2);
  });
});

describe("useRequestFileUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not hold a file back while offline, when another chat could be opened", async () => {
    vi.mocked(uploadDocument).mockRejectedValue(new Error("offline"));
    onlineManager.setOnline(false);
    try {
      const { result } = renderHook(() => useRequestFileUpload("request-1"), {
        wrapper: wrapperFor(createTestQueryClient()),
      });
      act(() => {
        result.current.mutate(new File(["x"], "plan.pdf"));
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it("stores the document and posts it with its filename to the conversation", async () => {
    vi.mocked(uploadDocument).mockResolvedValue({
      id: "document-1",
      kind: DocumentKind.Other,
      originalFilename: "financial-model.pdf",
      sizeBytes: 12,
    });
    vi.mocked(replyToMentorRequest).mockResolvedValue(
      mentorshipRequest({ id: "request-1" }),
    );
    const file = new File(["financial data"], "financial-model.pdf", {
      type: "application/pdf",
    });
    const { result } = renderHook(() => useRequestFileUpload("request-1"), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    await act(async () => {
      await result.current.mutateAsync(file);
    });

    expect(uploadDocument).toHaveBeenCalledWith(file, "other");
    expect(replyToMentorRequest).toHaveBeenCalledWith({
      id: "request-1",
      message: "Dosya paylaşıldı: financial-model.pdf",
      documentId: "document-1",
      answersQuestion: false,
    });
  });

  it("posts an uploaded document as a mentor message for mentor threads", async () => {
    vi.mocked(uploadDocument).mockResolvedValue({
      id: "document-2",
      kind: DocumentKind.Other,
      originalFilename: "research-notes.docx",
      sizeBytes: 24,
    });
    vi.mocked(postMentorMessage).mockResolvedValue(
      mentorshipRequest({ id: "request-1" }),
    );
    const file = new File(["notes"], "research-notes.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const { result } = renderHook(
      () => useRequestFileUpload("request-1", UserRole.Mentor),
      { wrapper: wrapperFor(createTestQueryClient()) },
    );

    await act(async () => {
      await result.current.mutateAsync(file);
    });

    expect(uploadDocument).toHaveBeenCalledWith(file, "other");
    expect(postMentorMessage).toHaveBeenCalledWith({
      id: "request-1",
      message: "Dosya paylaşıldı: research-notes.docx",
      documentId: "document-2",
    });
    expect(replyToMentorRequest).not.toHaveBeenCalled();
  });

  it("tells the sender when the file could not be uploaded", async () => {
    vi.mocked(uploadDocument).mockRejectedValue(
      new Error("Dosya boyut sınırını aşıyor."),
    );
    const file = new File(["big"], "deck.pdf", { type: "application/pdf" });
    const { result } = renderHook(() => useRequestFileUpload("request-1"), {
      wrapper: wrapperFor(createTestQueryClient()),
    });

    act(() => result.current.mutate(file));

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Dosya boyut sınırını aşıyor.",
        tone: ToastTone.Error,
      }),
    );
    expect(replyToMentorRequest).not.toHaveBeenCalled();
  });
});
