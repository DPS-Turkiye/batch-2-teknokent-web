import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCoordinatorMeetings } from "@/hooks/use-coordinator-meetings";
import { MeetingListStatus } from "@/interfaces/coordinator-meetings";
import {
  downloadCoordinatorMeetings,
  getCoordinatorMeeting,
  getCoordinatorMeetings,
} from "@/lib/client/coordinator-meetings";
import { EMPTY_MEETING_FILTERS } from "@/lib/coordinator-meetings";
import {
  meetingDetail,
  meetingList,
} from "@test/fixtures/coordinator-meetings";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/coordinator-meetings", () => ({
  getCoordinatorMeetings: vi.fn(),
  getCoordinatorMeeting: vi.fn(),
  downloadCoordinatorMeetings: vi.fn(),
}));

function renderMeetings() {
  const queryClient = createTestQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useCoordinatorMeetings(), { wrapper });
}

describe("useCoordinatorMeetings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCoordinatorMeetings).mockResolvedValue(meetingList());
    vi.mocked(getCoordinatorMeeting).mockResolvedValue(meetingDetail());
  });

  it("first asks for the backend's default range and shows the range it answered", async () => {
    const { result } = renderMeetings();

    await waitFor(() => expect(result.current.meetings).toHaveLength(1));
    expect(getCoordinatorMeetings).toHaveBeenCalledWith(EMPTY_MEETING_FILTERS);
    expect(result.current.from).toBe("2026-10-08");
    expect(result.current.to).toBe("2026-12-07");
    expect(result.current.page).toBe(1);
    expect(result.current.statuses).toEqual([
      { status: MeetingListStatus.Planned, count: 3 },
      { status: MeetingListStatus.Held, count: 1 },
      { status: MeetingListStatus.Unconfirmed, count: 0 },
      { status: MeetingListStatus.NoShow, count: 0 },
      { status: MeetingListStatus.Cancelled, count: 0 },
    ]);
  });

  it("sends both ends once one day changes, and starts again from the first page", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.from).toBe("2026-10-08"));

    act(() => result.current.setPage(3));
    act(() => result.current.setFrom("2026-11-01"));

    await waitFor(() =>
      expect(getCoordinatorMeetings).toHaveBeenLastCalledWith({
        ...EMPTY_MEETING_FILTERS,
        from: "2026-11-01",
        to: "2026-12-07",
        page: 0,
      }),
    );
  });

  it("does not ask while the range ends before it starts", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.from).toBe("2026-10-08"));
    vi.mocked(getCoordinatorMeetings).mockClear();

    act(() => result.current.setTo("2026-10-01"));

    expect(result.current.rangeValid).toBe(false);
    expect(getCoordinatorMeetings).not.toHaveBeenCalled();
  });

  it("clears the mentor when the range changes, and a cleared day is not sent", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.meetings).toHaveLength(1));

    act(() => result.current.setMentor("mentor-1"));
    act(() => result.current.setTo("2026-11-30"));

    expect(result.current.filters).toEqual({
      ...EMPTY_MEETING_FILTERS,
      from: "2026-10-08",
      to: "2026-11-30",
    });

    act(() => result.current.setFrom(""));

    expect(result.current.filters.from).toBeNull();
    expect(result.current.filters.to).toBe("2026-11-30");
  });

  it("leaves the other end to the backend when a day changes before the first answer", () => {
    vi.mocked(getCoordinatorMeetings).mockReturnValue(new Promise(() => {}));
    const { result } = renderMeetings();

    act(() => result.current.setTo("2026-11-30"));

    expect(result.current.filters).toEqual({
      ...EMPTY_MEETING_FILTERS,
      to: "2026-11-30",
    });
  });

  it("pins the backend's default start after a reset, not the start chosen before it", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.from).toBe("2026-10-08"));
    vi.mocked(getCoordinatorMeetings).mockResolvedValue(
      meetingList({ from: "2026-11-01", to: "2026-12-07" }),
    );
    act(() => result.current.setFrom("2026-11-01"));
    await waitFor(() => expect(result.current.isRefreshing).toBe(false));

    act(() => result.current.resetFilters());
    act(() => result.current.setTo("2026-11-30"));

    expect(result.current.filters.from).toBe("2026-10-08");
    expect(result.current.filters.to).toBe("2026-11-30");
  });

  it("keeps the last page on screen, marked as refreshing, while the next one loads", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.meetings).toHaveLength(1));
    vi.mocked(getCoordinatorMeetings).mockReturnValue(new Promise(() => {}));

    act(() => result.current.setStatus(MeetingListStatus.NoShow));

    await waitFor(() => expect(result.current.isRefreshing).toBe(true));
    expect(result.current.meetings).toHaveLength(1);
    expect(result.current.isLoading).toBe(false);
  });

  it("does not ask for a year the backend refuses, such as one still being typed", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.from).toBe("2026-10-08"));
    vi.mocked(getCoordinatorMeetings).mockClear();

    act(() => result.current.setFrom("0002-10-08"));

    expect(result.current.rangeValid).toBe(false);
    expect(getCoordinatorMeetings).not.toHaveBeenCalled();
  });

  it("clears the mentor when the program changes and drops an unknown status", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.meetings).toHaveLength(1));

    act(() => result.current.setMentor("mentor-1"));
    act(() => result.current.setStatus(MeetingListStatus.NoShow));
    act(() => result.current.setProgram("program-2"));

    expect(result.current.filters).toEqual({
      ...EMPTY_MEETING_FILTERS,
      programId: "program-2",
      status: MeetingListStatus.NoShow,
    });

    act(() => result.current.setStatus("LOST"));
    act(() => result.current.setProgram(""));

    expect(result.current.filters.status).toBeNull();
    expect(result.current.filters.programId).toBeNull();
  });

  it("reads one meeting only once it is opened, and forgets it when closed", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.meetings).toHaveLength(1));
    expect(getCoordinatorMeeting).not.toHaveBeenCalled();

    act(() => result.current.open("meeting-1"));

    await waitFor(() =>
      expect(result.current.detail?.goal).toBe("Yatırımcı sunumu hazır olsun"),
    );
    expect(getCoordinatorMeeting).toHaveBeenCalledWith("meeting-1");

    act(() => result.current.close());

    expect(result.current.selectedId).toBeNull();
    expect(result.current.detail).toBeNull();
  });

  it("asks for the file with the filters and the days on screen", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.canExport).toBe(true));

    act(() => result.current.setMentor("mentor-1"));
    // The rows on screen still belong to the old filters.
    expect(result.current.canExport).toBe(false);
    await waitFor(() => expect(result.current.canExport).toBe(true));
    act(() => result.current.exportFile());

    await waitFor(() =>
      expect(vi.mocked(downloadCoordinatorMeetings).mock.calls[0]?.[0]).toEqual(
        {
          ...EMPTY_MEETING_FILTERS,
          mentorId: "mentor-1",
          from: "2026-10-08",
          to: "2026-12-07",
        },
      ),
    );
  });

  it("has no file to offer for an invalid range", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.canExport).toBe(true));

    act(() => result.current.setTo("2026-10-01"));
    act(() => result.current.exportFile());

    expect(result.current.canExport).toBe(false);
    expect(downloadCoordinatorMeetings).not.toHaveBeenCalled();
  });

  it("resets every filter", async () => {
    const { result } = renderMeetings();
    await waitFor(() => expect(result.current.meetings).toHaveLength(1));

    act(() => result.current.setMentor("mentor-2"));
    act(() => result.current.resetFilters());

    expect(result.current.filters).toEqual(EMPTY_MEETING_FILTERS);
  });
});
