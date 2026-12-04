import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useMentorProgramApplications } from "@/hooks/use-mentor-program-applications";
import { ProgramMentorStatus } from "@/interfaces/program";
import { getMentorProgramApplications } from "@/lib/client/mentor-programs";
import { currentIdToken } from "@/lib/firebase/auth";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/mentor-programs", () => ({
  getMentorProgramApplications: vi.fn(),
}));
vi.mock("@/lib/firebase/auth", () => ({ currentIdToken: vi.fn() }));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => vi.clearAllMocks());

describe("useMentorProgramApplications", () => {
  it("reads the applications with the current Firebase token", async () => {
    vi.mocked(currentIdToken).mockResolvedValue("id-token");
    vi.mocked(getMentorProgramApplications).mockResolvedValue([
      {
        programId: "p1",
        programName: "Growth",
        status: ProgramMentorStatus.Pending,
        appliedAt: "2026-12-01T09:00:00Z",
        decidedAt: null,
      },
    ]);

    const { result } = renderHook(() => useMentorProgramApplications(), {
      wrapper,
    });

    await waitFor(() => expect(result.current.applications).toHaveLength(1));
    expect(getMentorProgramApplications).toHaveBeenCalledWith("id-token");
    expect(result.current.isError).toBe(false);
  });

  it("reports a failed read, not an empty list, without a Firebase sign-in", async () => {
    vi.mocked(currentIdToken).mockResolvedValue(null);

    const { result } = renderHook(() => useMentorProgramApplications(), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.applications).toEqual([]);
    expect(getMentorProgramApplications).not.toHaveBeenCalled();
  });

  it("keeps the list it already has when a later read fails", async () => {
    vi.mocked(currentIdToken).mockResolvedValue("id-token");
    vi.mocked(getMentorProgramApplications).mockResolvedValueOnce([
      {
        programId: "p1",
        programName: "Growth",
        status: ProgramMentorStatus.Pending,
        appliedAt: "2026-12-01T09:00:00Z",
        decidedAt: null,
      },
    ]);
    const client = createTestQueryClient();
    const { result } = renderHook(() => useMentorProgramApplications(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await waitFor(() => expect(result.current.applications).toHaveLength(1));

    vi.mocked(getMentorProgramApplications).mockRejectedValueOnce(
      new Error("boom"),
    );
    await act(() => client.refetchQueries());

    expect(result.current.isError).toBe(false);
    expect(result.current.applications).toHaveLength(1);
  });

  it("reports a failed read", async () => {
    vi.mocked(currentIdToken).mockResolvedValue("id-token");
    vi.mocked(getMentorProgramApplications).mockRejectedValue(
      new Error("boom"),
    );

    const { result } = renderHook(() => useMentorProgramApplications(), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.applications).toEqual([]);
  });
});
