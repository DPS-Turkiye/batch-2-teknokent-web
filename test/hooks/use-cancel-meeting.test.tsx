import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCancelMeeting } from "@/hooks/use-cancel-meeting";
import { MEETINGS_QUERY_KEY } from "@/hooks/use-meetings";
import {
  MeetingCancelCategory,
  MeetingStatus,
  type MeetingItem,
} from "@/interfaces/meeting";
import { cancelMeeting } from "@/lib/client/meetings";
import { MEETING_CANCEL_NOTE_MAX } from "@/lib/meeting-cancel";
import { useToastStore } from "@/stores/toast-store";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({ cancelMeeting: vi.fn() }));

const cancelled: MeetingItem = {
  id: "meeting-1",
  organizationId: "org-1",
  scheduledAt: "2026-12-09T10:00:00Z",
  durationMinutes: 45,
  status: MeetingStatus.Cancelled,
  cancelCategory: MeetingCancelCategory.Illness,
};

function renderCancel(onCancelled = vi.fn()) {
  const client = createTestQueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useCancelMeeting("meeting-1", onCancelled), {
    wrapper,
  });
  return { ...hook, invalidate, onCancelled };
}

describe("useCancelMeeting", () => {
  beforeEach(() => {
    vi.mocked(cancelMeeting).mockReset();
  });

  it("cannot be sent until a category is chosen", async () => {
    const { result } = renderCancel();

    expect(result.current.canSubmit).toBe(false);
    await act(() => result.current.submit());

    expect(cancelMeeting).not.toHaveBeenCalled();
  });

  it("sends the category and the trimmed note, then refreshes every view of the meeting", async () => {
    vi.mocked(cancelMeeting).mockResolvedValue(cancelled);
    const { result, invalidate, onCancelled } = renderCancel();

    act(() => {
      result.current.setCategory(MeetingCancelCategory.Illness);
      result.current.setNote("  Ateşim var ");
    });
    expect(result.current.canSubmit).toBe(true);
    await act(() => result.current.submit());

    expect(cancelMeeting).toHaveBeenCalledWith("meeting-1", {
      category: MeetingCancelCategory.Illness,
      note: "Ateşim var",
    });
    expect(onCancelled).toHaveBeenCalledWith(cancelled);
    expect(useToastStore.getState().toasts.at(-1)?.message).toBe(
      "Görüşme iptal edildi.",
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: MEETINGS_QUERY_KEY });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["meeting-room"] });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["mentorship-requests"],
    });
  });

  it("keeps the note within what the backend stores", () => {
    const { result } = renderCancel();

    act(() => result.current.setNote("a".repeat(MEETING_CANCEL_NOTE_MAX + 20)));

    expect(result.current.note).toHaveLength(MEETING_CANCEL_NOTE_MAX);
  });

  it("sends once while the first call runs", async () => {
    let finish: (meeting: MeetingItem) => void = () => undefined;
    vi.mocked(cancelMeeting).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const { result } = renderCancel();
    act(() => result.current.setCategory(MeetingCancelCategory.Other));

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.submit();
    });
    await waitFor(() => expect(result.current.isSubmitting).toBe(true));
    expect(result.current.canSubmit).toBe(false);
    await act(() => result.current.submit());
    await act(async () => {
      finish(cancelled);
      await first;
    });

    expect(cancelMeeting).toHaveBeenCalledTimes(1);
  });

  it("cannot be sent while the caller is not ready", async () => {
    const client = createTestQueryClient();
    const { result } = renderHook(
      () => useCancelMeeting("meeting-1", undefined, false),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        ),
      },
    );
    act(() => result.current.setCategory(MeetingCancelCategory.Other));

    expect(result.current.canSubmit).toBe(false);
    await act(() => result.current.submit());
    expect(cancelMeeting).not.toHaveBeenCalled();
  });

  it("shows the backend's refusal and calls nothing back", async () => {
    vi.mocked(cancelMeeting).mockRejectedValue(
      new Error("Başlamış bir görüşme iptal edilemez."),
    );
    const { result, onCancelled } = renderCancel();
    act(() => result.current.setCategory(MeetingCancelCategory.Emergency));

    await act(() => result.current.submit());

    await waitFor(() =>
      expect(result.current.error?.message).toBe(
        "Başlamış bir görüşme iptal edilemez.",
      ),
    );
    expect(onCancelled).not.toHaveBeenCalled();

    act(() => result.current.setNote("Başka bir neden"));
    await waitFor(() => expect(result.current.error).toBeNull());
  });
});
