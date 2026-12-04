import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MEETINGS_QUERY_KEY, useMeetings } from "@/hooks/use-meetings";
import type { MeetingItem } from "@/interfaces/meeting";
import { getMeetings } from "@/lib/client/meetings";
import { MEET_LINK_POLL_LIMIT_MS, MEET_LINK_POLL_MS } from "@/lib/const";
import { menteeMeetingFixture } from "@test/fixtures/mentee-home";
import { queryWrapper } from "@test/fixtures/query-wrapper";

vi.mock("@/lib/client/meetings", () => ({ getMeetings: vi.fn() }));

const LINK = "https://meet.google.com/abc-defg-hij";

function meeting(meetLink: string | null, id = "m1"): MeetingItem {
  return menteeMeetingFixture({
    id,
    mentorId: "mentor-1",
    scheduledAt: "2026-12-03T15:00:00Z",
    meetLink,
  });
}

async function flush(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe("useMeetings", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T11:51:30Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("refetches until a new meeting's link arrives, then stops", async () => {
    vi.mocked(getMeetings)
      .mockResolvedValueOnce([meeting(null)])
      .mockResolvedValue([meeting(LINK)]);
    const { result } = renderHook(
      () => useMeetings({ pollPendingLinks: true }),
      { wrapper: queryWrapper().wrapper },
    );
    await flush();
    expect(result.current.data?.[0]?.meetLink).toBeNull();

    // The poll timer starts once the first answer is in, so allow two intervals.
    await flush(MEET_LINK_POLL_MS * 2);
    expect(result.current.data?.[0]?.meetLink).toBe(LINK);
    expect(getMeetings).toHaveBeenCalledTimes(2);

    await flush(MEET_LINK_POLL_MS * 4);
    expect(getMeetings).toHaveBeenCalledTimes(2);
  });

  it("gives up after a few minutes when the link never comes", async () => {
    vi.mocked(getMeetings).mockResolvedValue([meeting(null)]);
    renderHook(() => useMeetings({ pollPendingLinks: true }), {
      wrapper: queryWrapper().wrapper,
    });
    await flush();

    await flush(MEET_LINK_POLL_LIMIT_MS + MEET_LINK_POLL_MS);
    // The first answer, then one poll per interval until the window closes.
    const calls = 1 + MEET_LINK_POLL_LIMIT_MS / MEET_LINK_POLL_MS;
    expect(getMeetings).toHaveBeenCalledTimes(calls);

    await flush(MEET_LINK_POLL_LIMIT_MS);
    expect(getMeetings).toHaveBeenCalledTimes(calls);
  });

  it("polls again when another meeting starts waiting after it gave up", async () => {
    vi.mocked(getMeetings).mockResolvedValue([meeting(null)]);
    const { queryClient, wrapper } = queryWrapper();
    renderHook(() => useMeetings({ pollPendingLinks: true }), { wrapper });
    await flush();
    await flush(MEET_LINK_POLL_LIMIT_MS * 2);
    const gaveUpAt = vi.mocked(getMeetings).mock.calls.length;

    vi.mocked(getMeetings).mockResolvedValue([
      meeting(null),
      meeting(null, "m2"),
    ]);
    await act(() =>
      queryClient.invalidateQueries({ queryKey: MEETINGS_QUERY_KEY }),
    );
    await flush(MEET_LINK_POLL_MS * 3);

    expect(vi.mocked(getMeetings).mock.calls.length).toBeGreaterThan(
      gaveUpAt + 1,
    );
  });

  it("does not poll unless the view asks for it", async () => {
    vi.mocked(getMeetings).mockResolvedValue([meeting(null)]);
    renderHook(() => useMeetings(), { wrapper: queryWrapper().wrapper });
    await flush();

    await flush(MEET_LINK_POLL_MS * 3);
    expect(getMeetings).toHaveBeenCalledTimes(1);
  });
});
