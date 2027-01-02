import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/common/toaster";
import { useAppSession } from "@/components/providers/session-provider";
import { useMakeLeader } from "@/hooks/use-make-leader";
import { useOrganizationPrograms } from "@/hooks/use-programs";
import type { useTeamChanges } from "@/hooks/use-team-changes";
import { Edition } from "@/interfaces/edition";
import { UserAccountStatus } from "@/interfaces/session";
import { makeTeamLeader } from "@/lib/client/team-changes";
import { appSession } from "@test/fixtures/session";
import { memberFixture } from "@test/fixtures/startup-team";
import { leaveRequestOf } from "@test/fixtures/team-changes";
import { loadingQuery, successQuery } from "@test/mocks/query-results";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: vi.fn(),
}));
vi.mock("@/hooks/use-programs", () => ({ useOrganizationPrograms: vi.fn() }));
vi.mock("@/lib/client/team-changes", () => ({ makeTeamLeader: vi.fn() }));

type Changes = ReturnType<typeof useTeamChanges>;

const founder = memberFixture("founder", { founder: true });
const cto = memberFixture("cto");

function changes(overrides: Partial<Changes> = {}): Changes {
  return {
    alone: false,
    canLeave: true,
    cancel: vi.fn(),
    cancellingId: null,
    changeFor: () => null,
    closeLeave: vi.fn(),
    confirmLeave: vi.fn(),
    confirmingLeave: false,
    inProgram: true,
    isLeaving: false,
    leaderRequestWaiting: false,
    myChange: null,
    openLeave: vi.fn(),
    refresh: vi.fn(),
    requestedByMe: () => false,
    setSuccessorId: vi.fn(),
    successorId: "",
    successors: [],
    viewerIsLeader: true,
    ...overrides,
  };
}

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

const render = (overrides: Partial<Changes> = {}) =>
  renderHook(() => useMakeLeader(changes(overrides)), { wrapper }).result;

describe("useMakeLeader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAppSession).mockReturnValue(appSession({ userId: "founder" }));
    vi.mocked(useOrganizationPrograms).mockReturnValue(
      successQuery({ programs: [], activeProgramId: null }),
    );
  });

  it("offers an approved member to the leader only", () => {
    expect(render().current.canMake(cto)).toBe(true);
    expect(render().current.canMake(founder)).toBe(false);
    expect(
      render().current.canMake(
        memberFixture("new", { status: UserAccountStatus.Pending }),
      ),
    ).toBe(false);
    expect(render({ viewerIsLeader: false }).current.canMake(cto)).toBe(false);
  });

  it("offers nobody on the way out, and nobody while a leader request waits", () => {
    expect(
      render({ changeFor: () => leaveRequestOf("cto") }).current.canMake(cto),
    ).toBe(false);
    expect(render({ leaderRequestWaiting: true }).current.canMake(cto)).toBe(
      false,
    );
  });

  it("waits until it knows whether the startup is in a program", () => {
    vi.mocked(useOrganizationPrograms).mockReturnValue(loadingQuery());
    expect(render().current.canMake(cto)).toBe(false);
  });

  it("is off in the ODTÜ edition", () => {
    vi.mocked(useAppSession).mockReturnValue(
      appSession({ userId: "founder", edition: Edition.Odtu }),
    );
    expect(render().current.canMake(cto)).toBe(false);
  });

  it("says the request went to the coordinator", async () => {
    vi.mocked(makeTeamLeader).mockResolvedValue({ waitingForApproval: true });
    const result = render();

    act(() => result.current.ask(cto));
    act(() => result.current.confirm());

    expect(
      await screen.findByText("Takım lideri talebi koordinatöre gönderildi."),
    ).toBeInTheDocument();
    expect(makeTeamLeader).toHaveBeenCalledWith("cto");
    expect(result.current.chosen).toBeNull();
  });

  it("names the new leader when it happened at once", async () => {
    vi.mocked(makeTeamLeader).mockResolvedValue({ waitingForApproval: false });
    const result = render({ inProgram: false });

    act(() => result.current.ask(cto));
    act(() => result.current.confirm());

    expect(
      await screen.findByText("Yeni takım lideri: Kerem Aksoy."),
    ).toBeInTheDocument();
  });

  it("keeps the dialog open and shows why it failed", async () => {
    vi.mocked(makeTeamLeader).mockRejectedValue(new Error("Olmadı."));
    const result = render();

    act(() => result.current.ask(cto));
    act(() => result.current.confirm());

    expect(await screen.findByText("Olmadı.")).toBeInTheDocument();
    await waitFor(() => expect(result.current.isSending).toBe(false));
    expect(result.current.chosen).toEqual(cto);
  });
});
