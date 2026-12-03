import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useMenteePictureHref } from "@/hooks/use-profile-picture-links";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { UserRole, type AppSession } from "@/interfaces/session";
import { getMentorRequests } from "@/lib/client/mentor-requests";
import { getRegularMentorships } from "@/lib/client/mentorships";
import { mentorshipRequest } from "@test/fixtures/mentorship-requests";
import { appSession } from "@test/fixtures/session";
import { createTestQueryClient } from "@test/test-utils";

const mockSession = vi.fn<() => AppSession | null>();

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => mockSession(),
}));
vi.mock("@/lib/client/mentor-requests", () => ({
  getMentorRequests: vi.fn(),
}));
vi.mock("@/lib/client/mentorships", () => ({
  getRegularMentorships: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

describe("useMenteePictureHref", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getMentorRequests).mockResolvedValue([
      mentorshipRequest({ organizationId: "asked", mentorId: "viewer-1" }),
      mentorshipRequest({
        id: "req-2",
        organizationId: "declined",
        status: MentorshipRequestStatus.Declined,
      }),
    ]);
    vi.mocked(getRegularMentorships).mockResolvedValue([]);
  });

  it("opens the mentees of startups with a live request to the mentor", async () => {
    mockSession.mockReturnValue(
      appSession({ userId: "viewer-1", role: UserRole.Mentor }),
    );
    const { result } = renderHook(() => useMenteePictureHref(), { wrapper });

    await waitFor(() => {
      expect(
        result.current({ userId: "mentee-1", organizationId: "asked" }),
      ).toBe("/people/mentee-1");
    });
    expect(
      result.current({ userId: "mentee-2", organizationId: "declined" }),
    ).toBeNull();
  });

  it("opens nothing for a mentee viewer or without a session", () => {
    mockSession.mockReturnValue(
      appSession({ userId: "viewer-1", role: UserRole.Mentee }),
    );
    const { result, rerender } = renderHook(() => useMenteePictureHref(), {
      wrapper,
    });
    expect(
      result.current({ userId: "teammate", organizationId: "asked" }),
    ).toBeNull();

    mockSession.mockReturnValue(null);
    rerender();
    expect(
      result.current({ userId: "teammate", organizationId: "asked" }),
    ).toBeNull();
    expect(getMentorRequests).not.toHaveBeenCalled();
  });
});
