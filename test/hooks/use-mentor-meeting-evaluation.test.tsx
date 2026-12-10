import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RATED_MEETINGS_QUERY_KEY } from "@/hooks/use-meetings-awaiting-feedback";
import { useMentorMeetingEvaluation } from "@/hooks/use-mentor-meeting-evaluation";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  clearMeetingNoShow,
  finishMeetingRecording,
  getMeetingFeedback,
  getMeetings,
  markMeetingNoShow,
  postMeetingFeedback,
  setMeetingHeld,
  type MeetingFeedbackItem,
} from "@/lib/client/meetings";
import { getMentorRequests } from "@/lib/client/mentor-requests";
import { OutcomeClarity } from "@/types/mentor-evaluation";
import { mentorshipRequest } from "@test/fixtures/mentorship-requests";
import { queryWrapper } from "@test/fixtures/query-wrapper";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({
  getMeetings: vi.fn(),
  getMeetingFeedback: vi.fn(),
  postMeetingFeedback: vi.fn(),
  setMeetingHeld: vi.fn(),
  markMeetingNoShow: vi.fn(),
  clearMeetingNoShow: vi.fn(),
  finishMeetingRecording: vi.fn(),
}));

vi.mock("@/lib/client/mentor-requests", () => ({
  getMentorRequests: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

const meeting: MeetingItem = {
  id: "m1",
  organizationId: "org-1",
  organizationName: "Döngü",
  mentorshipRequestId: "r1",
  scheduledAt: "2026-09-05T11:00:00Z",
  durationMinutes: 45,
  agenda: "UX Flow Review",
  status: MeetingStatus.Completed,
};

/** The mentor's evaluation of the meeting, as the backend keeps it. */
function sentFeedback(
  overrides: Partial<MeetingFeedbackItem> = {},
): MeetingFeedbackItem {
  return {
    id: "f1",
    meetingId: "m1",
    authorId: "mentor-1",
    ratings: [4, 3],
    benefits: [],
    createdAt: "2026-09-05T12:00:00Z",
    ...overrides,
  };
}

describe("useMentorMeetingEvaluation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getMeetings).mockResolvedValue([meeting]);
    vi.mocked(getMentorRequests).mockResolvedValue([
      mentorshipRequest({
        id: "r1",
        requesterName: "Gülse Buran",
        programName: "Growth Circuit 2026",
      }),
    ]);
    vi.mocked(getMeetingFeedback).mockResolvedValue(null);
  });

  it("ends a recording still running once, even when the meetings are read again", async () => {
    const recording = (): MeetingItem => ({
      ...meeting,
      status: MeetingStatus.Scheduled,
      transcribeRequested: true,
      botDispatchedAt: "2026-09-05T10:58:00Z",
    });
    vi.mocked(getMeetings).mockImplementation(async () => [recording()]);
    vi.mocked(finishMeetingRecording).mockResolvedValue();
    const client = createTestQueryClient();
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });

    await waitFor(() =>
      expect(finishMeetingRecording).toHaveBeenCalledWith("m1"),
    );
    await waitFor(() =>
      expect(vi.mocked(getMeetings).mock.calls.length).toBeGreaterThan(1),
    );
    await act(() => client.invalidateQueries());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(finishMeetingRecording).toHaveBeenCalledTimes(1);
  });

  it("carries on with the evaluation when the recording cannot be ended", async () => {
    vi.mocked(getMeetings).mockResolvedValue([
      {
        ...meeting,
        status: MeetingStatus.Scheduled,
        transcribeRequested: true,
        botDispatchedAt: "2026-09-05T10:58:00Z",
      },
    ]);
    vi.mocked(finishMeetingRecording).mockRejectedValue(
      new Error("provider down"),
    );
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper,
    });

    await waitFor(() => expect(finishMeetingRecording).toHaveBeenCalled());
    act(() => result.current.setPreparedness(4));

    expect(result.current.error).toBeNull();
    expect(result.current.answered).toBe(1);
  });

  it("asks nothing when the meeting has no bot recording it", async () => {
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(finishMeetingRecording).not.toHaveBeenCalled();
  });

  it("describes the meeting and waits for all three answers", async () => {
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await waitFor(() =>
      expect(result.current.meta).toContain("Döngü · Gülse · UX Flow Review"),
    );
    expect(result.current.startupInitials).toBe("D");
    expect(result.current.programName).toBe("Growth Circuit 2026");
    expect(result.current.isSent).toBe(false);
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.setPreparedness(4));
    act(() => result.current.toggleQuality("Hazırlıklı"));
    expect(result.current.answered).toBe(2);
    expect(result.current.canSubmit).toBe(false);
    act(() => result.current.setClarity(OutcomeClarity.Partly));
    expect(result.current.canSubmit).toBe(true);
  });

  it("unticks a quality chosen twice", async () => {
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.toggleQuality("Odaklı"));
    act(() => result.current.toggleQuality("Odaklı"));

    expect(result.current.answers.qualities).toEqual([]);
  });

  it("sends the answers and switches to the sent state", async () => {
    vi.mocked(postMeetingFeedback).mockResolvedValue(
      sentFeedback({ ratings: [5, 5], benefits: ["Saygılı"] }),
    );
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.setPreparedness(5);
      result.current.toggleQuality("Saygılı");
      result.current.setClarity(OutcomeClarity.Yes);
      result.current.setNote("Metrikleri getirsinler.");
    });
    act(() => result.current.submit());

    await waitFor(() => expect(result.current.isSent).toBe(true));
    expect(postMeetingFeedback).toHaveBeenCalledWith("m1", {
      ratings: [5, 5],
      benefits: ["Saygılı", "Metrikleri getirsinler."],
    });
  });

  it("refreshes the home's list of meetings awaiting evaluation once it is sent", async () => {
    vi.mocked(postMeetingFeedback).mockResolvedValue(sentFeedback());
    const { queryClient, wrapper: cacheWrapper } = queryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper: cacheWrapper,
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.setPreparedness(4);
      result.current.toggleQuality("Odaklı");
      result.current.setClarity(OutcomeClarity.Partly);
    });
    act(() => result.current.submit());

    await waitFor(() => expect(result.current.isSent).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: RATED_MEETINGS_QUERY_KEY,
    });
  });

  it("marks the meeting rated in the home's cached list right away", async () => {
    vi.mocked(postMeetingFeedback).mockResolvedValue(sentFeedback());
    const { queryClient, wrapper: cacheWrapper } = queryWrapper();
    const homeKey = [...RATED_MEETINGS_QUERY_KEY, ["m0", "m1"]];
    queryClient.setQueryData(homeKey, ["m0"]);
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper: cacheWrapper,
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => {
      result.current.setPreparedness(4);
      result.current.toggleQuality("Odaklı");
      result.current.setClarity(OutcomeClarity.Yes);
    });
    act(() => result.current.submit());

    await waitFor(() => expect(result.current.isSent).toBe(true));
    expect(queryClient.getQueryData(homeKey)).toEqual(["m0", "m1"]);
  });

  it("opens straight on the sent state when the mentor already evaluated it", async () => {
    vi.mocked(getMeetingFeedback).mockResolvedValue(sentFeedback());
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSent).toBe(true));
  });

  it("confirms the meeting was held and reads the answer back from the meetings list", async () => {
    vi.mocked(setMeetingHeld).mockResolvedValue({
      ...meeting,
      heldConfirmedAt: "2026-09-05T12:00:00Z",
    });
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.held).toBe(false);

    vi.mocked(getMeetings).mockResolvedValue([
      { ...meeting, heldConfirmedAt: "2026-09-05T12:00:00Z" },
    ]);
    act(() => result.current.confirmHeld());

    await waitFor(() => expect(result.current.held).toBe(true));
    expect(setMeetingHeld).toHaveBeenCalledWith("m1", true);

    act(() => result.current.undoHeld());
    await waitFor(() =>
      expect(setMeetingHeld).toHaveBeenLastCalledWith("m1", false),
    );
  });

  it("saves the trimmed note with the mark and closes the form", async () => {
    vi.mocked(markMeetingNoShow).mockResolvedValue(meeting);
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.openNoShow());
    act(() => result.current.setNoShowNote("  Haber vermedi "));
    expect(result.current.noShowOpen).toBe(true);
    vi.mocked(getMeetings).mockResolvedValue([
      { ...meeting, noShowAt: "2026-09-05T12:00:00Z" },
    ]);
    act(() => result.current.confirmNoShow());

    await waitFor(() => expect(result.current.noShow).toBe(true));
    expect(markMeetingNoShow).toHaveBeenCalledWith("m1", "Haber vermedi");
    expect(result.current.noShowOpen).toBe(false);
    expect(result.current.noShowNote).toBe("");
  });

  it("undoes the mark", async () => {
    vi.mocked(getMeetings).mockResolvedValue([
      { ...meeting, noShowAt: "2026-09-05T12:00:00Z" },
    ]);
    vi.mocked(clearMeetingNoShow).mockResolvedValue(meeting);
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper,
    });
    await waitFor(() => expect(result.current.noShow).toBe(true));

    vi.mocked(getMeetings).mockResolvedValue([meeting]);
    act(() => result.current.undoNoShow());

    await waitFor(() => expect(result.current.noShow).toBe(false));
    expect(clearMeetingNoShow).toHaveBeenCalledWith("m1");
  });

  it("keeps the form and its note when saving fails", async () => {
    vi.mocked(markMeetingNoShow).mockRejectedValue(new Error("Olmadı"));
    const { result } = renderHook(() => useMentorMeetingEvaluation("m1"), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.openNoShow());
    act(() => result.current.setNoShowNote("Haber vermedi"));
    act(() => result.current.confirmNoShow());

    await waitFor(() =>
      expect(result.current.noShowError?.message).toBe("Olmadı"),
    );
    expect(result.current.noShowOpen).toBe(true);
    expect(result.current.noShowNote).toBe("Haber vermedi");
  });
});
