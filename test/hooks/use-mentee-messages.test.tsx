import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useMenteeMessages } from "@/hooks/use-mentee-messages";
import {
  useMarkChatRead,
  useReplyForm,
  useRequestFileUpload,
} from "@/hooks/use-mentorship-requests";
import type { MeetingItem } from "@/interfaces/meeting";
import {
  MentorshipRequestMessageType,
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { chatMessage } from "@test/fixtures/chat-threads";
import { programThreadsStub } from "@test/fixtures/coordinator-conversations";
import {
  menteeMeetingFixture,
  menteeRequestFixture,
} from "@test/fixtures/mentee-home";
import { myAnnouncementsStub } from "@test/fixtures/program-announcements";
import { idleMutation } from "@test/mocks/query-results";

const asked = menteeRequestFixture({
  id: "asked",
  status: MentorshipRequestStatus.MoreInfoRequested,
  createdAt: "2026-09-01T09:00:00Z",
  messages: [
    chatMessage("q", "2026-09-02T09:00:00Z", {
      messageType: MentorshipRequestMessageType.MentorQuestion,
    }),
  ],
});
const accepted = menteeRequestFixture({
  id: "accepted",
  status: MentorshipRequestStatus.Accepted,
  createdAt: "2026-09-10T09:00:00Z",
});
const refused = menteeRequestFixture({
  id: "refused",
  mentorId: "mentor-2",
  status: MentorshipRequestStatus.Declined,
  createdAt: "2026-08-01T09:00:00Z",
});
const teammates = menteeRequestFixture({
  id: "teammates",
  requesterId: "mentee-2",
  mentorId: "mentor-3",
  createdAt: "2026-09-20T09:00:00Z",
});

let requests: MentorshipRequest[] = [];
let meetings: { data: MeetingItem[] | undefined };
const sendReply = vi.fn<ReturnType<typeof useReplyForm>["sendReply"]>();
const programThreads = programThreadsStub();
const announcements = myAnnouncementsStub();

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ session: { userId: "mentee-1" } }),
}));
vi.mock("@/hooks/use-meetings", () => ({ useMeetings: () => meetings }));
vi.mock("@/hooks/use-mentorship-requests", () => ({
  useMentorshipRequests: () => ({
    data: requests,
    error: null,
    isLoading: false,
  }),
  useMarkChatRead: vi.fn(),
  useReplyForm: vi.fn(),
  useRequestFileUpload: vi.fn(),
}));
vi.mock("@/hooks/use-program-announcements", () => ({
  useMyAnnouncements: () => announcements,
}));
vi.mock("@/hooks/use-program-threads", () => ({
  useProgramThreads: () => programThreads,
}));

describe("useMenteeMessages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requests = [teammates, accepted, asked, refused];
    meetings = { data: [] };
    programThreads.openId = null;
    announcements.openProgramId = null;
    vi.mocked(useReplyForm).mockReturnValue({
      reply: "Merhaba",
      setReply: vi.fn(),
      sendReply,
      isSending: false,
      error: null,
    });
    vi.mocked(useRequestFileUpload).mockReturnValue(idleMutation());
  });

  it("has one chat per mentor and none of a teammate's", () => {
    const { result } = renderHook(() => useMenteeMessages());

    expect(result.current.threads.map((thread) => thread.key)).toEqual([
      "mentor-1",
      "mentor-2",
    ]);
    expect(result.current.isActiveMentorship).toBe(true);
  });

  it("opens the chat of the request a link names", () => {
    const { result } = renderHook(() => useMenteeMessages(null, "refused"));

    expect(result.current.active?.key).toBe("mentor-2");
  });

  it("sends a plain message on the newest open request, without answering the question", () => {
    renderHook(() => useMenteeMessages());

    expect(useReplyForm).toHaveBeenLastCalledWith(
      "accepted",
      false,
      "mentor-1",
    );
    expect(useRequestFileUpload).toHaveBeenLastCalledWith(
      "accepted",
      UserRole.Mentee,
    );
  });

  it("answers the question's own request once Yanıtla was pressed, then writes plain messages again", async () => {
    const { result } = renderHook(() => useMenteeMessages());

    act(() => result.current.answer.start("asked"));
    expect(useReplyForm).toHaveBeenLastCalledWith("asked", true, "mentor-1");
    // A file is no answer.
    expect(useRequestFileUpload).toHaveBeenLastCalledWith(
      "accepted",
      UserRole.Mentee,
    );

    await act(() => result.current.messageForm.sendReply());
    expect(sendReply).toHaveBeenCalledTimes(1);
    expect(useReplyForm).toHaveBeenLastCalledWith(
      "accepted",
      false,
      "mentor-1",
    );
  });

  it("keeps a question picked while a plain message was still being sent", async () => {
    let sent = () => {};
    sendReply.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        sent = resolve;
      }),
    );
    const { result } = renderHook(() => useMenteeMessages());

    let sending = Promise.resolve();
    act(() => {
      sending = result.current.messageForm.sendReply();
    });
    act(() => result.current.answer.start("asked"));
    await act(async () => {
      sent();
      await sending;
    });

    expect(result.current.answer.question?.requestId).toBe("asked");
  });

  it("only reads a chat whose requests were all refused, but can still ask for a meeting", () => {
    const { result } = renderHook(() => useMenteeMessages(null, "refused"));

    expect(result.current.canWrite).toBe(false);
    expect(result.current.isActiveMentorship).toBe(false);
    expect(result.current.canPlan).toBe(true);
    act(() => result.current.openPlanning());
    expect(result.current.planning).toEqual({
      mentorId: "mentor-2",
      previous: refused,
    });
    act(() => result.current.closePlanning());
    expect(result.current.planning).toBeNull();
  });

  it("hides Görüşme planla while a meeting is ahead, or before the meetings are known", () => {
    meetings = {
      data: [
        menteeMeetingFixture({
          mentorId: "mentor-1",
          mentorshipRequestId: "asked",
          scheduledAt: "2090-01-01T10:00:00Z",
        }),
      ],
    };
    const { result, rerender } = renderHook(() => useMenteeMessages());
    expect(result.current.canPlan).toBe(false);

    // Still loading, or failed.
    meetings = { data: undefined };
    rerender();
    expect(result.current.canPlan).toBe(false);

    meetings = { data: [] };
    rerender();
    expect(result.current.canPlan).toBe(true);
  });

  it("closes a program thread and the announcements when a chat is picked", () => {
    const { result } = renderHook(() => useMenteeMessages());

    act(() => result.current.select("mentor-2"));

    expect(result.current.active?.key).toBe("mentor-2");
    expect(programThreads.close).toHaveBeenCalledTimes(1);
    expect(announcements.close).toHaveBeenCalledTimes(1);
  });

  it("marks the open chat as read, and none while a program thread or announcements cover it", () => {
    const { result, rerender } = renderHook(() => useMenteeMessages());
    expect(useMarkChatRead).toHaveBeenLastCalledWith(
      result.current.active,
      UserRole.Mentee,
    );

    programThreads.openId = "thread-1";
    rerender();
    expect(useMarkChatRead).toHaveBeenLastCalledWith(null, UserRole.Mentee);

    programThreads.openId = null;
    announcements.openProgramId = "program-1";
    rerender();
    expect(useMarkChatRead).toHaveBeenLastCalledWith(null, UserRole.Mentee);
  });
});
