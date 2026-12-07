import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCloseRequest } from "@/hooks/use-close-request";
import {
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { ToastTone } from "@/interfaces/toast";
import { decideMentorRequest } from "@/lib/client/mentor-requests";
import type { ToastInput } from "@/stores/toast-store";
import { mentorshipRequest } from "@test/fixtures/mentorship-requests";
import { createTestQueryClient, InLocale } from "@test/test-utils";

vi.mock("@/lib/client/mentor-requests", () => ({
  decideMentorRequest: vi.fn(),
}));

const showToast = vi.fn<(toast: ToastInput) => void>();

vi.mock("@/stores/toast-store", () => ({
  useToast: () => ({ showToast, dismiss: vi.fn() }),
}));

const stuck = mentorshipRequest({
  id: "req-stuck",
  status: MentorshipRequestStatus.Accepted,
});

function wrapperFor(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <InLocale locale="tr">{children}</InLocale>
      </QueryClientProvider>
    );
  };
}

function setup() {
  const queryClient = createTestQueryClient();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const hook = renderHook(() => useCloseRequest(), {
    wrapper: wrapperFor(queryClient),
  });
  return { ...hook, invalidate };
}

function pendingDecline() {
  let finish: (request: MentorshipRequest) => void = () => {};
  let fail: (error: Error) => void = () => {};
  vi.mocked(decideMentorRequest).mockImplementation(
    () =>
      new Promise((resolve, reject) => {
        finish = resolve;
        fail = reject;
      }),
  );
  return {
    finish: (request: MentorshipRequest) => finish(request),
    fail: (error: Error) => fail(error),
  };
}

const other = mentorshipRequest({
  id: "req-other",
  status: MentorshipRequestStatus.Accepted,
});

beforeEach(() => {
  vi.mocked(decideMentorRequest).mockReset();
  showToast.mockReset();
});

describe("useCloseRequest", () => {
  it("opens empty and needs a reason that is more than spaces", () => {
    const { result } = setup();

    act(() => result.current.open(stuck));
    expect(result.current.request).toBe(stuck);
    expect(result.current.canSave).toBe(false);

    act(() => result.current.setReason("   "));
    expect(result.current.canSave).toBe(false);
    act(() => result.current.save());
    expect(decideMentorRequest).not.toHaveBeenCalled();

    act(() => result.current.setReason("Düzenli mentorluğa geçtik"));
    expect(result.current.canSave).toBe(true);
  });

  it("declines the request with the trimmed reason, tells the mentor and closes", async () => {
    vi.mocked(decideMentorRequest).mockResolvedValue({
      ...stuck,
      status: MentorshipRequestStatus.Declined,
    });
    const { result } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.setReason("  Düzenli mentorluğa geçtik  "));
    act(() => result.current.save());

    await waitFor(() => expect(result.current.request).toBeNull());
    expect(vi.mocked(decideMentorRequest).mock.calls[0]?.[0]).toEqual({
      id: "req-stuck",
      status: MentorshipRequestStatus.Declined,
      message: "Düzenli mentorluğa geçtik",
      requestedDocuments: [],
    });
    expect(showToast).toHaveBeenCalledWith({
      message: "Talep kapatıldı; ekip nedenini görecek.",
      tone: ToastTone.Success,
    });
  });

  it("stays open with the backend's reason when the request has a meeting, and refreshes the list", async () => {
    vi.mocked(decideMentorRequest).mockRejectedValue(
      new Error("Bu talebin bir görüşmesi var."),
    );
    const { result, invalidate } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.setReason("Kapatıyorum"));
    act(() => result.current.save());

    await waitFor(() =>
      expect(result.current.error).toBe("Bu talebin bir görüşmesi var."),
    );
    expect(result.current.request).toBe(stuck);
    expect(showToast).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["mentorship-requests", "MENTOR"],
    });

    act(() => result.current.open(stuck));
    expect(result.current.error).toBe("");
  });

  it("sends one decline when save is pressed twice", async () => {
    const decline = pendingDecline();
    const { result } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.setReason("Kapatıyorum"));
    act(() => {
      result.current.save();
      result.current.save();
    });
    await waitFor(() => expect(result.current.isSaving).toBe(true));
    await act(async () => decline.finish({ ...stuck }));

    expect(decideMentorRequest).toHaveBeenCalledTimes(1);
  });

  it("leaves another request's dialog alone when an earlier close finishes", async () => {
    const decline = pendingDecline();
    const { result } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.setReason("Kapatıyorum"));
    act(() => result.current.save());
    await waitFor(() => expect(result.current.isSaving).toBe(true));
    act(() => result.current.open(other));
    await act(async () => decline.finish({ ...stuck }));

    await waitFor(() => expect(showToast).toHaveBeenCalledTimes(1));
    expect(result.current.request).toBe(other);
  });

  it("does not show an earlier close's failure on another request's dialog", async () => {
    const decline = pendingDecline();
    const { result } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.setReason("Kapatıyorum"));
    act(() => result.current.save());
    await waitFor(() => expect(result.current.isSaving).toBe(true));
    act(() => result.current.open(other));
    await act(async () => decline.fail(new Error("Hata")));

    expect(result.current.request).toBe(other);
    expect(result.current.error).toBe("");
  });

  it("keeps the dialog while closing and starts a reopened one clean", async () => {
    const decline = pendingDecline();
    const { result } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.setReason("Kapatıyorum"));
    act(() => result.current.save());
    await waitFor(() => expect(result.current.isSaving).toBe(true));

    act(() => result.current.close());
    expect(result.current.request).toBe(stuck);

    await act(async () => decline.finish({ ...stuck }));
    await waitFor(() => expect(result.current.request).toBeNull());

    act(() => result.current.open(stuck));
    expect(result.current.reason).toBe("");
    expect(result.current.error).toBe("");
  });
});
