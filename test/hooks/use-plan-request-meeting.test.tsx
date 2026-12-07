import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useMentorMeetingDuration } from "@/hooks/use-mentor-meeting-duration";
import { usePlanRequestMeeting } from "@/hooks/use-plan-request-meeting";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { ToastTone } from "@/interfaces/toast";
import { logMentorshipMeeting } from "@/lib/client/mentor-requests";
import { PlanMeetingIssue } from "@/lib/plan-request-meeting";
import type { ToastInput } from "@/stores/toast-store";
import { mentorshipRequest } from "@test/fixtures/mentorship-requests";
import { createTestQueryClient, freezeDate, InLocale } from "@test/test-utils";

vi.mock("@/lib/client/mentor-requests", () => ({
  logMentorshipMeeting: vi.fn(),
}));

vi.mock("@/hooks/use-mentor-meeting-duration", () => ({
  useMentorMeetingDuration: vi.fn(() => ({ minutes: 45, ready: true })),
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
  const onPlanned = vi.fn<() => void>();
  const hook = renderHook(() => usePlanRequestMeeting(onPlanned), {
    wrapper: wrapperFor(queryClient),
  });
  return { ...hook, invalidate, onPlanned };
}

beforeEach(() => {
  freezeDate("2026-09-08T09:00:00");
  vi.mocked(logMentorshipMeeting).mockReset();
  vi.mocked(useMentorMeetingDuration).mockReturnValue({
    minutes: 45,
    ready: true,
  });
  showToast.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("usePlanRequestMeeting", () => {
  it("opens empty and only shows an issue once a time is being entered", () => {
    const { result } = setup();

    act(() => result.current.open(stuck));

    expect(result.current.request).toBe(stuck);
    expect(result.current.visibleIssue).toBeNull();
    expect(result.current.canSave).toBe(false);

    act(() => result.current.updateSlot({ date: "2026-09-08", time: "08:00" }));
    expect(result.current.visibleIssue).toBe(PlanMeetingIssue.Past);
  });

  it("books the meeting on the request, refreshes the lists and closes", async () => {
    vi.mocked(logMentorshipMeeting).mockResolvedValue({
      id: "meeting-9",
      organizationId: "org-1",
      mentorshipRequestId: "req-stuck",
      scheduledAt: "2026-09-10T07:00:00.000Z",
      durationMinutes: 45,
      status: MeetingStatus.Scheduled,
    });
    const { result, invalidate, onPlanned } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.updateSlot({ date: "2026-09-10", time: "10:00" }));
    act(() => result.current.setTranscribeRequested(true));
    expect(result.current.canSave).toBe(true);
    act(() => result.current.save());

    await waitFor(() => expect(onPlanned).toHaveBeenCalledTimes(1));
    expect(logMentorshipMeeting).toHaveBeenCalledWith("req-stuck", {
      scheduledAt: "2026-09-10T07:00:00.000Z",
      durationMinutes: 45,
      status: MeetingStatus.Scheduled,
      transcribeRequested: true,
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["meetings"] });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["mentorship-requests"],
    });
    expect(showToast).toHaveBeenCalledWith({
      message: "Görüşme planlandı.",
      tone: ToastTone.Success,
    });
    expect(result.current.request).toBeNull();
  });

  it("books at the mentor's own meeting length, and waits until it is known", async () => {
    vi.mocked(useMentorMeetingDuration).mockReturnValue({
      minutes: 30,
      ready: false,
    });
    vi.mocked(logMentorshipMeeting).mockResolvedValue({
      id: "meeting-9",
      organizationId: "org-1",
      mentorshipRequestId: "req-stuck",
      scheduledAt: "2026-09-10T07:00:00.000Z",
      durationMinutes: 30,
      status: MeetingStatus.Scheduled,
    });
    const { result, rerender, onPlanned } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.updateSlot({ date: "2026-09-10", time: "10:00" }));
    expect(result.current.canSave).toBe(false);

    vi.mocked(useMentorMeetingDuration).mockReturnValue({
      minutes: 30,
      ready: true,
    });
    rerender();
    expect(result.current.canSave).toBe(true);
    act(() => result.current.save());

    await waitFor(() => expect(onPlanned).toHaveBeenCalledTimes(1));
    expect(logMentorshipMeeting).toHaveBeenCalledWith(
      "req-stuck",
      expect.objectContaining({ durationMinutes: 30 }),
    );
  });

  it("keeps the dialog open with the backend's reason when booking fails", async () => {
    vi.mocked(logMentorshipMeeting).mockRejectedValue(
      new Error("Bu saatte transkript botu dolu."),
    );
    const { result, onPlanned } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.updateSlot({ date: "2026-09-10", time: "10:00" }));
    act(() => result.current.save());

    await waitFor(() =>
      expect(result.current.error).toBe("Bu saatte transkript botu dolu."),
    );
    expect(result.current.request).toBe(stuck);
    expect(onPlanned).not.toHaveBeenCalled();
  });

  it("does not call the backend while the time cannot be booked", () => {
    const { result } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.updateSlot({ date: "2026-09-08", time: "08:00" }));
    act(() => result.current.save());

    expect(logMentorshipMeeting).not.toHaveBeenCalled();
  });

  it("starts a reopened dialog clean", async () => {
    vi.mocked(logMentorshipMeeting).mockRejectedValue(new Error("Hata"));
    const { result } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.updateSlot({ date: "2026-09-10", time: "10:00" }));
    act(() => result.current.setMeetLink("https://meet.google.com/x"));
    act(() => result.current.setTranscribeRequested(true));
    act(() => result.current.save());
    await waitFor(() => expect(result.current.error).toBe("Hata"));
    act(() => result.current.close());
    act(() => result.current.open(stuck));

    expect(result.current.slot).toEqual({ date: "", time: "" });
    expect(result.current.meetLink).toBe("");
    expect(result.current.transcribeRequested).toBe(false);
    expect(result.current.error).toBe("");
  });

  it("reports a time that has passed by the moment the mentor saves", () => {
    const { result } = setup();

    act(() => result.current.open(stuck));
    act(() => result.current.updateSlot({ date: "2026-09-08", time: "09:30" }));
    expect(result.current.canSave).toBe(true);

    freezeDate("2026-09-08T09:31:00");
    act(() => result.current.save());

    expect(logMentorshipMeeting).not.toHaveBeenCalled();
    expect(result.current.visibleIssue).toBe(PlanMeetingIssue.Past);
    expect(result.current.canSave).toBe(false);
  });

  it("stays open while saving and closes only the dialog the save came from", async () => {
    let finish: (meeting: MeetingItem) => void = () => undefined;
    vi.mocked(logMentorshipMeeting).mockReturnValue(
      new Promise<MeetingItem>((resolve) => {
        finish = resolve;
      }),
    );
    const { result, onPlanned } = setup();
    const other = mentorshipRequest({
      id: "req-other",
      status: MentorshipRequestStatus.Accepted,
    });

    act(() => result.current.open(stuck));
    act(() => result.current.updateSlot({ date: "2026-09-10", time: "10:00" }));
    act(() => result.current.save());
    await waitFor(() => expect(result.current.isSaving).toBe(true));

    act(() => result.current.close());
    expect(result.current.request).toBe(stuck);

    act(() => result.current.open(other));
    act(() =>
      finish({
        id: "meeting-9",
        organizationId: "org-1",
        mentorshipRequestId: "req-stuck",
        scheduledAt: "2026-09-10T07:00:00.000Z",
        durationMinutes: 45,
        status: MeetingStatus.Scheduled,
      }),
    );

    await waitFor(() => expect(showToast).toHaveBeenCalledTimes(1));
    expect(result.current.request).toBe(other);
    expect(onPlanned).not.toHaveBeenCalled();
  });
});
