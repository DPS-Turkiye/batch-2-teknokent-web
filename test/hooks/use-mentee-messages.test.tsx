import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useMenteeMessages } from "@/hooks/use-mentee-messages";
import {
  useMarkRequestRead,
  useReplyForm,
} from "@/hooks/use-mentorship-requests";
import {
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { programThreadsStub } from "@test/fixtures/coordinator-conversations";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";
import { myAnnouncementsStub } from "@test/fixtures/program-announcements";

const requests: MentorshipRequest[] = [
  menteeRequestFixture({
    id: "pending",
    status: MentorshipRequestStatus.Pending,
  }),
  menteeRequestFixture({
    id: "more-info",
    status: MentorshipRequestStatus.MoreInfoRequested,
  }),
  menteeRequestFixture({
    id: "counter",
    status: MentorshipRequestStatus.CounterProposed,
  }),
  menteeRequestFixture({
    id: "accepted",
    status: MentorshipRequestStatus.Accepted,
  }),
  menteeRequestFixture({
    id: "declined",
    status: MentorshipRequestStatus.Declined,
  }),
  menteeRequestFixture({
    id: "withdrawn",
    status: MentorshipRequestStatus.Withdrawn,
  }),
];

const programThreads = programThreadsStub();
const announcements = myAnnouncementsStub();

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ session: { userId: "mentee-1" } }),
}));
vi.mock("@/hooks/use-mentorship-requests", () => ({
  useMentorshipRequests: () => ({
    data: requests,
    error: null,
    isLoading: false,
  }),
  useMarkRequestRead: vi.fn(),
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
    programThreads.openId = null;
    announcements.openProgramId = null;
  });

  it("opens a chat for a request the mentor has not accepted yet, but not for a closed one", () => {
    const { result } = renderHook(() => useMenteeMessages());

    expect(
      result.current.threads.flatMap((thread) =>
        thread.topics.map((request) => request.id),
      ),
    ).toEqual(["pending", "more-info", "counter", "accepted"]);
    expect(result.current.activeId).toBe("pending");
  });

  it("puts one mentor's requests in one row and replies to the topic that is open", () => {
    const { result } = renderHook(() => useMenteeMessages());
    expect(result.current.threads).toHaveLength(1);

    act(() => result.current.select("counter"));

    expect(result.current.activeId).toBe("counter");
    expect(result.current.topics.find((topic) => topic.isCurrent)?.id).toBe(
      "counter",
    );
    expect(useReplyForm).toHaveBeenLastCalledWith("counter");
    expect(programThreads.close).toHaveBeenCalledTimes(1);
    expect(announcements.close).toHaveBeenCalledTimes(1);
  });

  it("marks the open chat as read, and none while a program thread or announcements cover it", () => {
    const { rerender } = renderHook(() => useMenteeMessages());
    expect(useMarkRequestRead).toHaveBeenLastCalledWith(
      requests[0],
      UserRole.Mentee,
    );

    programThreads.openId = "thread-1";
    rerender();
    expect(useMarkRequestRead).toHaveBeenLastCalledWith(null, UserRole.Mentee);

    programThreads.openId = null;
    announcements.openProgramId = "program-1";
    rerender();
    expect(useMarkRequestRead).toHaveBeenLastCalledWith(null, UserRole.Mentee);
  });
});
