import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useMentorMessages } from "@/hooks/use-mentor-messages";
import type { MeetingItem } from "@/interfaces/meeting";
import {
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { programThreadsStub } from "@test/fixtures/coordinator-conversations";
import {
  menteeMeetingFixture,
  menteeRequestFixture,
} from "@test/fixtures/mentee-home";
import { myAnnouncementsStub } from "@test/fixtures/program-announcements";

type ViewState = {
  requests: MentorshipRequest[];
  meetings: MeetingItem[] | undefined;
  requestsError: Error | null;
  requestsLoading: boolean;
  userId: string | null;
};

const state = vi.hoisted((): ViewState => ({
  requests: [],
  meetings: [],
  requestsError: null,
  requestsLoading: false,
  userId: "mentor-1",
}));
const hooks = vi.hoisted(() => ({
  useMarkChatRead: vi.fn(),
  useMentorshipRequests: vi.fn((_role: string) => ({
    data: state.requests,
    error: state.requestsError,
    isLoading: state.requestsLoading,
  })),
  useMentorMessageForm: vi.fn((id: string | null) => ({ formFor: id })),
  useRequestFileUpload: vi.fn((id: string | null, role: string) => ({
    uploadFor: id,
    role,
  })),
}));
const viewport = vi.hoisted(() => ({ isAtLeastWide: vi.fn(() => true) }));
const threads = programThreadsStub();
const announcements = myAnnouncementsStub();

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({
    session: state.userId === null ? null : { userId: state.userId },
  }),
}));
vi.mock("@/hooks/use-mentorship-requests", () => hooks);
vi.mock("@/lib/viewport", () => viewport);
vi.mock("@/hooks/use-meetings", () => ({
  useMeetings: () => ({
    data: state.meetings,
  }),
}));
vi.mock("@/hooks/use-program-threads", () => ({
  useProgramThreads: vi.fn(() => threads),
}));
vi.mock("@/hooks/use-program-announcements", () => ({
  useMyAnnouncements: () => announcements,
}));

const accepted = menteeRequestFixture({
  id: "accepted",
  requesterId: "ada",
  status: MentorshipRequestStatus.Accepted,
});
const pending = menteeRequestFixture({
  id: "pending",
  requesterId: "can",
  status: MentorshipRequestStatus.Pending,
});
const declined = menteeRequestFixture({
  id: "declined",
  requesterId: "ece",
  createdAt: "2026-08-01T10:00:00Z",
  status: MentorshipRequestStatus.Declined,
});

describe("useMentorMessages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.requests = [declined, pending, accepted];
    state.meetings = [];
    state.requestsError = null;
    state.requestsLoading = false;
    state.userId = "mentor-1";
    viewport.isAtLeastWide.mockReturnValue(true);
    threads.openId = null;
    announcements.openProgramId = null;
  });

  it("reads the mentor's side of the requests", () => {
    renderHook(() => useMentorMessages());

    expect(hooks.useMentorshipRequests).toHaveBeenCalledWith(UserRole.Mentor);
  });

  it("lists one chat per person, refused ones too, and opens the first", () => {
    const { result } = renderHook(() => useMentorMessages());

    expect(result.current.threads.map(({ key }) => key)).toEqual([
      "can",
      "ada",
      "ece",
    ]);
    expect(result.current.active?.key).toBe("can");
    expect(result.current.viewerUserId).toBe("mentor-1");
  });

  it("opens the preferred conversation from the link", () => {
    const { result } = renderHook(() => useMentorMessages("accepted"));

    expect(result.current.active?.key).toBe("ada");
  });

  it("puts a person's requests in one chat, and writes on the newest open one", () => {
    state.requests = [
      menteeRequestFixture({
        id: "second",
        requesterId: "ada",
        status: MentorshipRequestStatus.Pending,
        createdAt: "2026-09-20T10:00:00Z",
      }),
      accepted,
    ];

    const { result } = renderHook(() => useMentorMessages("accepted"));

    expect(result.current.threads).toHaveLength(1);
    expect(result.current.active?.key).toBe("ada");
    expect(result.current.awaitingRequest?.id).toBe("second");
    expect(hooks.useMentorMessageForm).toHaveBeenLastCalledWith(
      "second",
      "ada",
    );
  });

  it("plans a meeting with the person of the open chat, unless one is ahead", () => {
    const { result, rerender } = renderHook(() =>
      useMentorMessages("accepted"),
    );
    expect(result.current.canPlan).toBe(true);
    act(() => result.current.openPlanning());
    expect(result.current.planningRequest).toBe(accepted);
    act(() => result.current.closePlanning());
    expect(result.current.planningRequest).toBeNull();

    state.meetings = [
      menteeMeetingFixture({
        mentorId: "mentor-1",
        mentorshipRequestId: "accepted",
        scheduledAt: "2090-01-01T10:00:00Z",
      }),
    ];
    rerender();
    expect(result.current.canPlan).toBe(false);

    // Still loading, or failed.
    state.meetings = undefined;
    rerender();
    expect(result.current.canPlan).toBe(false);
  });

  it("plans nothing with someone who left the startup, though they can still write", () => {
    state.requests = [{ ...accepted, requesterOnTeam: false }];
    const { result } = renderHook(() => useMentorMessages("accepted"));

    expect(result.current.canWrite).toBe(true);
    expect(result.current.canPlan).toBe(false);
  });

  it("links the mentorship going on, even when the person asked for something else since", () => {
    state.requests = [
      { ...accepted, createdAt: "2026-09-01T10:00:00Z" },
      { ...declined, requesterId: "ada", createdAt: "2026-09-20T10:00:00Z" },
    ];
    const { result, rerender } = renderHook(() => useMentorMessages());
    expect(result.current.detailRequest?.id).toBe("accepted");

    state.requests = [declined];
    rerender();
    expect(result.current.detailRequest?.id).toBe("declined");
  });

  it("marks the chat on screen as read, and none while the list, a program thread or announcements cover it", () => {
    const { result, rerender } = renderHook(() => useMentorMessages());
    expect(hooks.useMarkChatRead).toHaveBeenLastCalledWith(
      expect.objectContaining({ key: "can" }),
      UserRole.Mentor,
    );

    threads.openId = "thread-1";
    rerender();
    expect(hooks.useMarkChatRead).toHaveBeenLastCalledWith(
      null,
      UserRole.Mentor,
    );

    threads.openId = null;
    announcements.openProgramId = "program-1";
    rerender();
    expect(hooks.useMarkChatRead).toHaveBeenLastCalledWith(
      null,
      UserRole.Mentor,
    );

    announcements.openProgramId = null;
    viewport.isAtLeastWide.mockReturnValue(false);
    rerender();
    expect(hooks.useMarkChatRead).toHaveBeenLastCalledWith(
      null,
      UserRole.Mentor,
    );

    act(() => result.current.select("ada"));
    expect(hooks.useMarkChatRead).toHaveBeenLastCalledWith(
      expect.objectContaining({ key: "ada" }),
      UserRole.Mentor,
    );
  });

  it("only reads a chat whose requests were all refused", () => {
    const { result } = renderHook(() => useMentorMessages("declined"));

    expect(result.current.active?.key).toBe("ece");
    expect(result.current.canWrite).toBe(false);
    expect(result.current.canPlan).toBe(false);
    expect(hooks.useRequestFileUpload).toHaveBeenLastCalledWith(
      null,
      UserRole.Mentor,
    );
  });

  it("keeps the mentor's own pick over the link, until the link changes", () => {
    const { result, rerender } = renderHook(
      ({ preferred }) => useMentorMessages(preferred),
      { initialProps: { preferred: "pending" } },
    );

    act(() => result.current.select("ada"));
    expect(result.current.active?.key).toBe("ada");

    rerender({ preferred: "pending" });
    expect(result.current.active?.key).toBe("ada");

    rerender({ preferred: "accepted" });
    rerender({ preferred: "pending" });
    expect(result.current.active?.key).toBe("can");
  });

  it("hands the active conversation to the message form and the mentor's file upload", () => {
    renderHook(() => useMentorMessages("accepted"));

    expect(hooks.useMentorMessageForm).toHaveBeenLastCalledWith(
      "accepted",
      "ada",
    );
    expect(hooks.useRequestFileUpload).toHaveBeenLastCalledWith(
      "accepted",
      UserRole.Mentor,
    );
  });

  it("has no active conversation, meeting or label when there are none", () => {
    state.requests = [];
    state.userId = null;

    const { result } = renderHook(() => useMentorMessages());

    expect(result.current.active).toBeNull();
    expect(result.current.activeMeeting).toBeNull();
    expect(result.current.meetingLabel).toBeNull();
    expect(result.current.viewerUserId).toBe("");
  });

  it("labels the active conversation's past meeting as its last one", () => {
    const meeting = menteeMeetingFixture({
      id: "met",
      mentorId: "mentor-1",
      mentorshipRequestId: "accepted",
      scheduledAt: "2020-01-01T10:00:00Z",
    });
    state.meetings = [meeting];

    const { result } = renderHook(() => useMentorMessages("accepted"));

    expect(result.current.activeMeeting).toEqual(meeting);
    expect(result.current.meetingLabel).toMatch(/^Son görüşme /);
  });

  it("passes the requests' loading state and error through", () => {
    state.requestsLoading = true;
    state.requestsError = new Error("offline");

    const { result } = renderHook(() => useMentorMessages());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.error).toEqual(new Error("offline"));
  });

  it("closes the program thread and announcements when a conversation is picked", () => {
    const { result } = renderHook(() => useMentorMessages());

    act(() => result.current.select("ada"));

    expect(threads.close).toHaveBeenCalledTimes(1);
    expect(announcements.close).toHaveBeenCalledTimes(1);
  });

  it("opens a program thread in place of the announcements, and the reverse", () => {
    const { result } = renderHook(() => useMentorMessages());

    act(() => result.current.openProgramThread("thread-1"));
    expect(announcements.close).toHaveBeenCalledTimes(1);
    expect(threads.open).toHaveBeenCalledWith("thread-1");

    act(() => result.current.openAnnouncements("program-1"));
    expect(threads.close).toHaveBeenCalledTimes(1);
    expect(announcements.open).toHaveBeenCalledWith("program-1");
  });

  it("starts on the list, and shows the thread once one is picked", () => {
    const { result } = renderHook(() => useMentorMessages());
    expect(result.current.panelOpen).toBe(false);

    act(() => result.current.select("ada"));
    expect(result.current.panelOpen).toBe(true);

    act(() => result.current.backToList());
    expect(result.current.panelOpen).toBe(false);
    expect(result.current.active?.key).toBe("ada");
  });

  it("shows the thread straight away when a link names one", () => {
    const { result } = renderHook(() => useMentorMessages("accepted"));
    expect(result.current.panelOpen).toBe(true);

    const linkedThread = renderHook(() => useMentorMessages(null, "thread-1"));
    expect(linkedThread.result.current.panelOpen).toBe(true);
  });

  it("shows the thread again when the link changes to another conversation", () => {
    const noLink: { preferred: string | null } = { preferred: null };
    const { result, rerender } = renderHook(
      ({ preferred }: { preferred: string | null }) =>
        useMentorMessages(preferred),
      { initialProps: noLink },
    );
    expect(result.current.panelOpen).toBe(false);

    rerender({ preferred: "accepted" });
    expect(result.current.panelOpen).toBe(true);
  });

  it("shows a program thread or the announcements once opened", () => {
    const { result } = renderHook(() => useMentorMessages());

    act(() => result.current.openProgramThread("thread-1"));
    expect(result.current.panelOpen).toBe(true);

    act(() => result.current.backToList());
    act(() => result.current.openAnnouncements("program-1"));
    expect(result.current.panelOpen).toBe(true);
  });

  it("shows the coordinator thread a later link names", () => {
    const noLink: { thread: string | null } = { thread: null };
    const { result, rerender } = renderHook(
      ({ thread }: { thread: string | null }) =>
        useMentorMessages(null, thread),
      { initialProps: noLink },
    );
    expect(result.current.panelOpen).toBe(false);

    rerender({ thread: "thread-1" });
    expect(result.current.panelOpen).toBe(true);
  });
});
