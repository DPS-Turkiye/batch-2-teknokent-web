import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { useMentorMeetingDuration } from "@/hooks/use-mentor-meeting-duration";
import type { MentorAvailabilitySettings } from "@/interfaces/mentor";
import { getAvailabilitySettings } from "@/lib/client/mentor-profile";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/mentor-profile", () => ({
  getAvailabilitySettings: vi.fn(),
}));

function settings(
  defaultMeetingDurationMinutes: number,
): MentorAvailabilitySettings {
  return {
    rules: [],
    exceptions: [],
    menteeCapacity: null,
    defaultMeetingDurationMinutes,
    meetingBufferMinutes: 10,
  };
}

function renderDuration() {
  const client = createTestQueryClient();
  return renderHook(() => useMentorMeetingDuration(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe("useMentorMeetingDuration", () => {
  it("is not ready until the mentor's settings load, then uses their own length", async () => {
    vi.mocked(getAvailabilitySettings).mockResolvedValue(settings(30));

    const { result } = renderDuration();

    expect(result.current.ready).toBe(false);
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.minutes).toBe(30);
  });

  it("settles on the fixed request length when the settings cannot be read", async () => {
    vi.mocked(getAvailabilitySettings).mockRejectedValue(new Error("down"));

    const { result } = renderDuration();

    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.minutes).toBe(45);
  });
});
