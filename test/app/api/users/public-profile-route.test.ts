import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/users/[id]/public-profile/route";
import type { PersonPublicProfile } from "@/interfaces/person-public-profile";
import { UserRole } from "@/interfaces/session";
import { fetchPersonPublicProfile } from "@/lib/api/user-profile";
import { SessionRequiredError } from "@/lib/server/session-error";
import { getSessionIds } from "@/lib/session";
import { backendRefusal, backendResponse } from "@test/fixtures/route-handlers";

vi.mock("@/lib/api/user-profile", () => ({
  fetchPersonPublicProfile: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ getSessionIds: vi.fn() }));

const profile: PersonPublicProfile = {
  id: "person-2",
  fullName: "Örnek Kişi",
  role: UserRole.Mentee,
  jobTitle: null,
  organizationId: "org-1",
  organizationName: "Örnek Girişim",
  personalOrganization: false,
  bio: "Ürün odaklı kurucu",
  linkedinUrl: null,
  expertise: [],
};

// The id in the query is what a browser could forge; the route must ignore it.
const request = new NextRequest(
  "http://localhost/api/users/person-2/public-profile?actorId=someone-else",
);
const params = { params: Promise.resolve({ id: "person-2" }) };

describe("/api/users/[id]/public-profile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSessionIds).mockResolvedValue({
      userId: "viewer-1",
      organizationId: "org-9",
    });
  });

  it("refuses without a session and never asks the backend", async () => {
    vi.mocked(getSessionIds).mockRejectedValue(new SessionRequiredError());

    const response = await GET(request, params);

    expect(response.status).toBe(401);
    expect(fetchPersonPublicProfile).not.toHaveBeenCalled();
  });

  it("asks as the session user, not the forged actor", async () => {
    vi.mocked(fetchPersonPublicProfile).mockResolvedValue(
      backendResponse(profile),
    );

    const response = await GET(request, params);

    expect(fetchPersonPublicProfile).toHaveBeenCalledWith(
      "person-2",
      "viewer-1",
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(profile);
  });

  it("passes the backend's not found through for someone unrelated", async () => {
    vi.mocked(fetchPersonPublicProfile).mockResolvedValue(
      backendRefusal(404, { message: "User not found: person-2" }),
    );

    const response = await GET(request, params);

    expect(response.status).toBe(404);
  });
});
