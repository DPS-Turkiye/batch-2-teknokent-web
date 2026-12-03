import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCreateMeetingReview } from "@/hooks/use-create-meeting-review";
import type { CreateMeetingBatch } from "@/interfaces/meeting";
import { postMeetingPreview } from "@/lib/client/meetings";
import { createTestQueryClient, InLocale } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({ postMeetingPreview: vi.fn() }));

const session: CreateMeetingBatch = {
  scheduledAt: "2026-12-03T17:00:00.000Z",
  durationMinutes: 45,
  agenda: "Gündem",
  recipients: [{ programId: "p1", organizationId: "org-1" }],
};

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      <InLocale locale="tr">{children}</InLocale>
    </QueryClientProvider>
  );
}

function renderReview(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  return {
    onSubmit,
    ...renderHook(() => useCreateMeetingReview(onSubmit), { wrapper }),
  };
}

describe("useCreateMeetingReview", () => {
  beforeEach(() => {
    vi.mocked(postMeetingPreview).mockResolvedValue({
      teamCount: 1,
      callerBusy: false,
      otherMentors: [{ id: "m1", fullName: "Kemal", busy: false }],
    });
  });

  it("sends nothing before the check has answered", async () => {
    const { result, onSubmit } = renderReview();

    await act(() => result.current.confirm());

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("sends the checked session with the mentors picked, and none by default", async () => {
    const { result, onSubmit } = renderReview();
    act(() => result.current.start(session));
    await waitFor(() => expect(result.current.preview).not.toBeNull());

    await act(() => result.current.confirm());
    act(() => result.current.toggleMentor("m1"));
    await act(() => result.current.confirm());

    expect(onSubmit.mock.calls).toEqual([
      [{ ...session, copyToMentorIds: [] }],
      [{ ...session, copyToMentorIds: ["m1"] }],
    ]);
  });

  it("forgets the check and the picked mentors when the mentor goes back and checks again", async () => {
    const { result } = renderReview();
    act(() => result.current.start(session));
    await waitFor(() => expect(result.current.preview).not.toBeNull());
    act(() => result.current.toggleMentor("m1"));

    act(() => result.current.back());
    await waitFor(() => expect(result.current.preview).toBeNull());
    act(() => result.current.start(session));

    expect(result.current.copyTo).toEqual([]);
  });

  it("says when the check failed, in the backend's words or its own", async () => {
    vi.mocked(postMeetingPreview).mockRejectedValue("network");
    const { result } = renderReview();

    act(() => result.current.start(session));

    await waitFor(() =>
      expect(result.current.error).toBe(
        "Kimlere gideceği kontrol edilemedi. Tekrar dene.",
      ),
    );
  });
});
