import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { usePersonPage } from "@/hooks/use-person-page";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import type { PersonPublicProfile } from "@/interfaces/person-public-profile";
import { UserRole, type AppSession } from "@/interfaces/session";
import { getMentorRequests } from "@/lib/client/mentor-requests";
import { getPersonPublicProfile } from "@/lib/client/person-public-profile";
import { mentorshipRequest } from "@test/fixtures/mentorship-requests";
import { appSession } from "@test/fixtures/session";
import { createTestQueryClient } from "@test/test-utils";

const mockSession = vi.fn<() => AppSession | null>();
const replace = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => mockSession(),
}));
vi.mock("@/lib/client/mentor-requests", () => ({
  getMentorRequests: vi.fn(),
}));
vi.mock("@/lib/client/person-public-profile", () => ({
  getPersonPublicProfile: vi.fn(),
}));

const mentee: PersonPublicProfile = {
  id: "mentee-1",
  fullName: "Elif Kaya",
  role: UserRole.Mentee,
  jobTitle: "Kurucu",
  organizationId: "org-1",
  organizationName: "Örnek Girişim",
  personalOrganization: false,
  bio: null,
  linkedinUrl: null,
  expertise: [],
};

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

describe("usePersonPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getPersonPublicProfile).mockResolvedValue(mentee);
    vi.mocked(getMentorRequests).mockResolvedValue([
      mentorshipRequest({
        id: "req-1",
        requesterId: "mentee-1",
        status: MentorshipRequestStatus.Accepted,
      }),
      mentorshipRequest({ id: "req-2", requesterId: "someone-else" }),
    ]);
  });

  it("gives a mentor the public profile and the requests this person sent them", async () => {
    mockSession.mockReturnValue(
      appSession({ userId: "mentor-1", role: UserRole.Mentor }),
    );
    const { result } = renderHook(() => usePersonPage("mentee-1"), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current.requests).toHaveLength(1);
    });
    expect(result.current.person).toEqual(mentee);
    expect(result.current.startupHref).toBe("/organizations/org-1");
    expect(result.current.homeHref).toBe("/mentor-dashboard");
    expect(result.current.requests?.[0]).toMatchObject({
      id: "req-1",
      status: MentorshipRequestStatus.Accepted,
      href: "/mentorships/requests/req-1",
    });
    expect(result.current.requests?.[0]?.date).not.toBe("");
    expect(getPersonPublicProfile).toHaveBeenCalledWith("mentee-1");
    expect(replace).not.toHaveBeenCalled();
  });

  it("shows a teammate no requests and links the team's own page", async () => {
    mockSession.mockReturnValue(
      appSession({
        userId: "mentee-2",
        role: UserRole.Mentee,
        organizationId: "org-1",
      }),
    );
    const { result } = renderHook(() => usePersonPage("mentee-1"), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current.person).toEqual(mentee);
    });
    expect(result.current.requests).toBeNull();
    expect(result.current.startupHref).toBe("/startup");
    expect(getMentorRequests).not.toHaveBeenCalled();
  });

  it("sends a mentor's page to the mentor profile", async () => {
    mockSession.mockReturnValue(
      appSession({ userId: "mentee-2", role: UserRole.Mentee }),
    );
    vi.mocked(getPersonPublicProfile).mockResolvedValue({
      ...mentee,
      id: "mentor-9",
      role: UserRole.Mentor,
    });
    const { result } = renderHook(() => usePersonPage("mentor-9"), {
      wrapper,
    });

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/mentors/mentor-9");
    });
    expect(result.current.redirecting).toBe(true);
    expect(result.current.redirectingOwn).toBe(false);
    expect(result.current.person).toBeNull();
  });

  it("sends a mentee's own page to Profilim", async () => {
    mockSession.mockReturnValue(
      appSession({ userId: "mentee-1", role: UserRole.Mentee }),
    );
    const { result } = renderHook(() => usePersonPage("mentee-1"), {
      wrapper,
    });

    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/profile/personal");
    });
    expect(result.current.redirectingOwn).toBe(true);
    expect(getPersonPublicProfile).not.toHaveBeenCalled();
  });

  it("hides the requests until the mentor's list arrives, and says when it failed", async () => {
    mockSession.mockReturnValue(
      appSession({ userId: "mentor-1", role: UserRole.Mentor }),
    );
    vi.mocked(getMentorRequests).mockRejectedValue(new Error("down"));
    const { result } = renderHook(() => usePersonPage("mentee-1"), {
      wrapper,
    });

    expect(result.current.requests).toBeNull();
    expect(result.current.requestsFailed).toBe(false);
    await waitFor(() => {
      expect(result.current.requestsFailed).toBe(true);
    });
    expect(result.current.requests).toBeNull();
  });

  it("gives someone with the mentor permission the mentor's view, on their own home", async () => {
    mockSession.mockReturnValue(
      appSession({
        userId: "coord-1",
        role: UserRole.Coordinator,
        permissions: [UserRole.Coordinator, UserRole.Mentor],
      }),
    );
    const { result } = renderHook(() => usePersonPage("mentee-1"), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current.requests).toHaveLength(1);
    });
    expect(result.current.startupHref).toBe("/organizations/org-1");
    expect(result.current.mentorHome).toBe(false);
    expect(result.current.homeHref).toBe("/dashboard");
  });

  it("reports the backend's not found", async () => {
    mockSession.mockReturnValue(
      appSession({ userId: "mentor-1", role: UserRole.Mentor }),
    );
    vi.mocked(getPersonPublicProfile).mockRejectedValue(
      new Error("Kullanıcı bulunamadı."),
    );
    const { result } = renderHook(() => usePersonPage("stranger"), {
      wrapper,
    });

    await waitFor(() => {
      expect(result.current.error).toBe("Kullanıcı bulunamadı.");
    });
    expect(result.current.person).toBeNull();
  });
});
