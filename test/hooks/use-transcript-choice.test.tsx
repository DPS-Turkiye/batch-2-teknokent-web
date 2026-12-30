import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/common/toaster";
import { useTranscriptChoice } from "@/hooks/use-transcript-choice";
import { updateMeeting } from "@/lib/client/meetings";
import { menteeMeetingFixture } from "@test/fixtures/mentee-home";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({ updateMeeting: vi.fn() }));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      <>
        {children}
        <Toaster />
      </>
    </QueryClientProvider>
  );
}

describe("useTranscriptChoice", () => {
  beforeEach(() => vi.clearAllMocks());

  it("turns the transcript off when it was on", async () => {
    const meeting = { ...menteeMeetingFixture(), transcribeRequested: true };
    vi.mocked(updateMeeting).mockResolvedValue(meeting);
    const { result } = renderHook(() => useTranscriptChoice(meeting), {
      wrapper,
    });

    expect(result.current.transcribeRequested).toBe(true);
    act(() => result.current.toggleTranscript());

    await waitFor(() =>
      expect(updateMeeting).toHaveBeenCalledWith(meeting.id, {
        transcribeRequested: false,
      }),
    );
  });

  it("says why a change was refused", async () => {
    vi.mocked(updateMeeting).mockRejectedValue(new Error("Kayıt yeri dolu."));
    const { result } = renderHook(
      () => useTranscriptChoice(menteeMeetingFixture()),
      { wrapper },
    );

    act(() => result.current.toggleTranscript());

    expect(await screen.findByText("Kayıt yeri dolu.")).toBeInTheDocument();
  });
});
