import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useMentorProgramJoin } from "@/hooks/use-mentor-program-join";
import { PROGRAMS_QUERY_KEY } from "@/hooks/use-programs";
import {
  ProgramMentorInvitedBy,
  ProgramMentorStatus,
  type Program,
} from "@/interfaces/program";
import { ToastTone } from "@/interfaces/toast";
import { ClientApiError } from "@/lib/client/api";
import {
  getPrograms,
  requestToJoinPrograms,
  type RefusedJoinRequest,
} from "@/lib/client/programs";
import type { ToastInput } from "@/stores/toast-store";
import { program, programMentor } from "@test/fixtures/program";
import { createTestQueryClient, InLocale } from "@test/test-utils";

vi.mock("@/lib/client/programs", () => ({
  getPrograms: vi.fn(),
  requestToJoinPrograms: vi.fn(),
}));

const showToast = vi.fn<(toast: ToastInput) => void>();

vi.mock("@/stores/toast-store", () => ({
  useToast: () => ({ showToast, dismiss: vi.fn() }),
}));

const MENTOR_ID = "mentor-1";

const seed = program({
  id: "seed",
  name: "Seed",
  mentors: [
    programMentor({
      mentorId: MENTOR_ID,
      status: ProgramMentorStatus.Accepted,
      invitedBy: ProgramMentorInvitedBy.Mentor,
    }),
  ],
});
const stars = program({ id: "stars", name: "METUStars" });
const growth = program({ id: "growth", name: "Growth" });

function wrapperFor(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <InLocale locale="tr">{children}</InLocale>
      </QueryClientProvider>
    );
  };
}

async function setup(programs: Program[] = [seed, stars, growth]) {
  vi.mocked(getPrograms).mockResolvedValue(programs);
  const queryClient = createTestQueryClient();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const hook = renderHook(() => useMentorProgramJoin(MENTOR_ID), {
    wrapper: wrapperFor(queryClient),
  });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return { ...hook, invalidate };
}

beforeEach(() => vi.clearAllMocks());

describe("useMentorProgramJoin", () => {
  it("lists the mentor's programs and the open ones they can still ask for", async () => {
    const { result } = await setup();

    expect(result.current.memberships).toEqual([
      {
        programId: "seed",
        programName: "Seed",
        status: ProgramMentorStatus.Accepted,
      },
    ]);
    expect(result.current.joinable).toEqual([
      { id: "stars", name: "METUStars" },
      { id: "growth", name: "Growth" },
    ]);
    expect(result.current.isPicking).toBe(false);
    expect(result.current.canSend).toBe(false);
  });

  it("sends only the ticked programs, then closes the picker and reloads the programs", async () => {
    vi.mocked(requestToJoinPrograms).mockResolvedValue([]);
    const { result, invalidate } = await setup();

    act(() => result.current.openPicker());
    act(() => result.current.togglePick("stars"));
    act(() => result.current.togglePick("growth"));
    act(() => result.current.togglePick("growth"));
    expect(result.current.picked).toEqual(["stars"]);
    expect(result.current.canSend).toBe(true);

    act(() => result.current.send());

    await waitFor(() => expect(result.current.isPicking).toBe(false));
    expect(vi.mocked(requestToJoinPrograms).mock.calls[0]?.[0]).toEqual([
      "stars",
    ]);
    expect(showToast).toHaveBeenCalledWith({
      message: "Talebin koordinatöre gönderildi.",
      tone: ToastTone.Success,
    });
    expect(result.current.picked).toEqual([]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: PROGRAMS_QUERY_KEY });
  });

  it("keeps the refused programs ticked and shows the backend's reason", async () => {
    const refusal: RefusedJoinRequest = {
      programId: "growth",
      error: new ClientApiError("Bu adres programa kabul edilmiyor.", 400),
    };
    vi.mocked(requestToJoinPrograms).mockResolvedValue([refusal]);
    const { result, invalidate } = await setup();

    act(() => result.current.openPicker());
    act(() => result.current.togglePick("stars"));
    act(() => result.current.togglePick("growth"));
    act(() => result.current.send());

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Bu adres programa kabul edilmiyor.",
        tone: ToastTone.Error,
      }),
    );
    expect(showToast).toHaveBeenCalledWith({
      message: "Talebin koordinatöre gönderildi.",
      tone: ToastTone.Success,
    });
    expect(result.current.isPicking).toBe(true);
    expect(result.current.picked).toEqual(["growth"]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: PROGRAMS_QUERY_KEY });
  });

  it("reports a failure with a fallback text when the requests could not be sent", async () => {
    vi.mocked(requestToJoinPrograms).mockRejectedValue("network down");
    const { result } = await setup();

    act(() => result.current.openPicker());
    act(() => result.current.togglePick("stars"));
    act(() => result.current.send());

    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Talep gönderilemedi.",
        tone: ToastTone.Error,
      }),
    );
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(result.current.picked).toEqual(["stars"]);
  });

  it("sends nothing while nothing is ticked, and cancelling clears the picks", async () => {
    const { result } = await setup();

    act(() => result.current.openPicker());
    act(() => result.current.send());
    expect(requestToJoinPrograms).not.toHaveBeenCalled();

    act(() => result.current.togglePick("stars"));
    act(() => result.current.closePicker());
    expect(result.current.isPicking).toBe(false);
    expect(result.current.picked).toEqual([]);
  });

  it("reports a failed first load as an error", async () => {
    vi.mocked(getPrograms).mockRejectedValue(new Error("down"));
    const queryClient = createTestQueryClient();
    const { result } = renderHook(() => useMentorProgramJoin(MENTOR_ID), {
      wrapper: wrapperFor(queryClient),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.memberships).toEqual([]);
    expect(result.current.joinable).toEqual([]);
  });
});
