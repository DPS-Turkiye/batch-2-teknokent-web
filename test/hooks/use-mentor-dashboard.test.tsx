import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAppSession } from "@/components/providers/session-provider";
import { useMentorDashboard } from "@/hooks/use-mentor-dashboard";
import { ActionItemStatus } from "@/interfaces/action-item";
import { MeetingStatus } from "@/interfaces/meeting";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { UserRole, type AppSession } from "@/interfaces/session";
import { getActionItemsForRequests } from "@/lib/client/action-items";
import { getMyMeetingProposals } from "@/lib/client/meeting-proposals";
import { getMeetings, getRatedMeetingIds } from "@/lib/client/meetings";
import { getMentorRequests } from "@/lib/client/mentor-requests";
import { MEET_LINK_POLL_MS } from "@/lib/const";
import {
  menteeActionItemFixture,
  menteeMeetingFixture,
  menteeRequestFixture,
} from "@test/fixtures/mentee-home";
import { queryWrapper } from "@test/fixtures/query-wrapper";

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: vi.fn(),
}));
vi.mock("@/hooks/use-decision", () => ({
  useDecision: () => ({ decisionFor: "mentor" }),
}));
vi.mock("@/lib/client/mentor-requests", () => ({ getMentorRequests: vi.fn() }));
vi.mock("@/lib/client/meetings", () => ({
  getMeetings: vi.fn(),
  getRatedMeetingIds: vi.fn(),
}));
vi.mock("@/lib/client/meeting-proposals", () => ({
  getMyMeetingProposals: vi.fn(),
}));
vi.mock("@/lib/client/action-items", () => ({
  getActionItemsForRequests: vi.fn(),
}));

const mentor: AppSession = {
  userId: "mentor-1",
  email: "nihan@menton.test",
  fullName: "  Nihan   Öztürk ",
  jobTitle: "",
  role: UserRole.Mentor,
};

const acceptedA = menteeRequestFixture({
  id: "req-a",
  status: MentorshipRequestStatus.Accepted,
});
const acceptedB = menteeRequestFixture({
  id: "req-b",
  status: MentorshipRequestStatus.Accepted,
});
const pending = menteeRequestFixture({
  id: "req-p",
  status: MentorshipRequestStatus.Pending,
});
const declined = menteeRequestFixture({
  id: "req-d",
  status: MentorshipRequestStatus.Declined,
});

const lateTask = menteeActionItemFixture({
  id: "late",
  mentorshipRequestId: "req-a",
  status: ActionItemStatus.Open,
  dueDate: "2026-09-10",
});
const soonTask = menteeActionItemFixture({
  id: "soon",
  mentorshipRequestId: "req-a",
  status: ActionItemStatus.InProgress,
  dueDate: "2026-09-20",
});
const doneTask = menteeActionItemFixture({
  id: "done",
  mentorshipRequestId: "req-a",
  status: ActionItemStatus.Completed,
});
const cancelledTask = menteeActionItemFixture({
  id: "cancelled",
  mentorshipRequestId: "req-a",
  status: ActionItemStatus.Cancelled,
});
const otherTask = menteeActionItemFixture({
  id: "other",
  mentorshipRequestId: "req-b",
  status: ActionItemStatus.Open,
  dueDate: "2026-09-12",
});

const unreviewed = menteeMeetingFixture({
  id: "past",
  scheduledAt: "2026-09-14T09:00:00Z",
  status: MeetingStatus.Scheduled,
});
const upcoming = menteeMeetingFixture({
  id: "upcoming",
  scheduledAt: "2026-09-16T09:00:00Z",
  status: MeetingStatus.Scheduled,
});

async function renderDashboard() {
  const view = renderHook(() => useMentorDashboard(), queryWrapper());
  await waitFor(() => {
    expect(view.result.current.isLoadingTop).toBe(false);
    expect(view.result.current.isLoadingToday).toBe(false);
    expect(view.result.current.isLoadingReviews).toBe(false);
  });
  return view;
}

describe("useMentorDashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-15T10:00:00+03:00"));
    vi.mocked(useAppSession).mockReturnValue(mentor);
    vi.mocked(getMentorRequests).mockResolvedValue([
      pending,
      acceptedA,
      declined,
      acceptedB,
    ]);
    vi.mocked(getMeetings).mockResolvedValue([upcoming, unreviewed]);
    vi.mocked(getMyMeetingProposals).mockResolvedValue([]);
    vi.mocked(getRatedMeetingIds).mockResolvedValue([]);
    vi.mocked(getActionItemsForRequests).mockResolvedValue([
      soonTask,
      doneTask,
      lateTask,
      cancelledTask,
      otherTask,
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("reads the mentor's requests and asks for every accepted mentorship's tasks at once", async () => {
    await renderDashboard();

    expect(getMentorRequests).toHaveBeenCalledWith(UserRole.Mentor);
    expect(getActionItemsForRequests).toHaveBeenCalledWith(["req-a", "req-b"]);
  });

  it("greets the mentor by first name for the time of day", async () => {
    const { result } = await renderDashboard();

    expect(result.current.firstName).toBe("Nihan");
    expect(result.current.greeting).toBe("Günaydın");
  });

  it("greets with a fallback name when the session has none", async () => {
    vi.mocked(useAppSession).mockReturnValue({ ...mentor, fullName: "  " });

    const { result } = await renderDashboard();

    expect(result.current.firstName).toBe("Mentor");
  });

  it("splits the requests into pending and accepted mentorships", async () => {
    const { result } = await renderDashboard();

    expect(result.current.pending.map(({ id }) => id)).toEqual(["req-p"]);
    expect(result.current.accepted.map(({ id }) => id)).toEqual([
      "req-a",
      "req-b",
    ]);
  });

  it("lists every open task across mentorships, soonest due first", async () => {
    const { result } = await renderDashboard();

    expect(result.current.openActionItems.map(({ id }) => id)).toEqual([
      "late",
      "other",
      "soon",
    ]);
  });

  it("summarises each mentorship's tasks, leaving cancelled ones out of the progress", async () => {
    const { result } = await renderDashboard();

    const [first, second] = result.current.mentorships;
    expect(first).toMatchObject({
      request: acceptedA,
      openCount: 2,
      overdueCount: 1,
      progress: 33,
      ratio: { done: 1, total: 3 },
    });
    expect(first?.actionItems).toHaveLength(4);
    expect(second).toMatchObject({
      request: acceptedB,
      openCount: 1,
      overdueCount: 1,
      progress: 0,
      ratio: { done: 0, total: 1 },
    });
  });

  it("puts past meetings without notes up for review and picks the next meeting", async () => {
    const { result } = await renderDashboard();

    expect(result.current.awaitingReview.map(({ id }) => id)).toEqual(["past"]);
    expect(result.current.nextMeeting?.id).toBe("upcoming");
    expect(result.current.weekMeetingCount).toBe(2);
    expect(result.current.todayActions.length).toBeGreaterThan(0);
  });

  it("takes a meeting off both review lists once the mentor has sent its evaluation", async () => {
    vi.mocked(getRatedMeetingIds).mockResolvedValue(["past"]);

    const { result } = await renderDashboard();

    expect(getRatedMeetingIds).toHaveBeenCalledWith(["past"]);
    expect(result.current.awaitingReview).toEqual([]);
    expect(
      result.current.todayActions.some((action) => action.id === "past"),
    ).toBe(false);
  });

  it("keeps the review prompts when the sent evaluations cannot be read", async () => {
    vi.mocked(getRatedMeetingIds).mockRejectedValue(new Error("500"));

    const { result } = await renderDashboard();

    expect(result.current.awaitingReview.map(({ id }) => id)).toEqual(["past"]);
  });

  it("checks at most the newest twenty unwritten meetings for an evaluation", async () => {
    const pastMeetings = Array.from({ length: 25 }, (_, index) =>
      menteeMeetingFixture({
        id: `past-${String(index).padStart(2, "0")}`,
        scheduledAt: `2026-08-${String(index + 1).padStart(2, "0")}T09:00:00Z`,
        status: MeetingStatus.Scheduled,
      }),
    );
    vi.mocked(getMeetings).mockResolvedValue(pastMeetings);

    const { result } = await renderDashboard();

    const checked = vi.mocked(getRatedMeetingIds).mock.calls[0]?.[0];
    expect(checked).toHaveLength(20);
    expect(checked?.[0]).toBe("past-24");
    expect(result.current.awaitingReview).toHaveLength(20);
  });

  it("keeps the review lists loading until the sent evaluations are known", async () => {
    vi.mocked(getRatedMeetingIds).mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useMentorDashboard(), queryWrapper());

    await waitFor(() => expect(result.current.isLoadingTop).toBe(false));
    expect(result.current.isLoadingReviews).toBe(true);
    expect(result.current.isLoadingToday).toBe(true);
    expect(result.current.awaitingReview).toEqual([]);
  });

  it("asks for no tasks and shows an empty board for a mentor with no mentorships", async () => {
    vi.mocked(getMentorRequests).mockResolvedValue([]);
    vi.mocked(getMeetings).mockResolvedValue([]);

    const { result } = await renderDashboard();

    expect(getActionItemsForRequests).not.toHaveBeenCalled();
    expect(result.current.mentorships).toEqual([]);
    expect(result.current.openActionItems).toEqual([]);
    expect(result.current.nextMeeting).toBeUndefined();
    expect(result.current.todayActions).toEqual([]);
  });

  it("holds the top blocks back until the meetings and proposals load", () => {
    vi.mocked(getMyMeetingProposals).mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useMentorDashboard(), queryWrapper());

    expect(result.current.isLoadingTop).toBe(true);
  });

  it("shows a just-created meeting's Meet link once the backend adds it, without a reload", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-15T10:00:00+03:00"));
    const waiting = menteeMeetingFixture({
      id: "new",
      mentorId: "mentor-1",
      scheduledAt: "2026-09-17T09:00:00Z",
      meetLink: null,
      status: MeetingStatus.Scheduled,
    });
    vi.mocked(getMeetings)
      .mockResolvedValueOnce([waiting])
      .mockResolvedValue([
        { ...waiting, meetLink: "https://meet.google.com/abc-defg-hij" },
      ]);

    const { result } = renderHook(() => useMentorDashboard(), queryWrapper());
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(result.current.nextMeeting?.meetLink).toBeNull();

    await act(() => vi.advanceTimersByTimeAsync(MEET_LINK_POLL_MS * 2));

    expect(result.current.nextMeeting?.meetLink).toBe(
      "https://meet.google.com/abc-defg-hij",
    );
  });
});
