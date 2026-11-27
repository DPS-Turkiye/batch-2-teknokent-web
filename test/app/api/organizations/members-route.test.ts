import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/api/organizations/[id]/members/route";
import { fetchOrganizationMembers } from "@/lib/api/organization-members";
import { getSessionUser } from "@/lib/session";
import { backendRefusal, backendResponse } from "@test/fixtures/route-handlers";
import { appSession } from "@test/fixtures/session";

vi.mock("@/lib/api/organization-members", () => ({
  fetchOrganizationMembers: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ getSessionUser: vi.fn() }));

const request = new NextRequest(
  "http://localhost/api/organizations/org-1/members?actorId=someone-else",
);
const params = { params: Promise.resolve({ id: "org-1" }) };

describe("/api/organizations/[id]/members", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSessionUser).mockResolvedValue(
      appSession({ userId: "mentor-1" }),
    );
  });

  it("refuses without a session and never asks the backend", async () => {
    vi.mocked(getSessionUser).mockResolvedValue(null);

    const response = await GET(request, params);

    expect(response.status).toBe(401);
    expect(fetchOrganizationMembers).not.toHaveBeenCalled();
  });

  it("names the session user as the caller, not the forged actor", async () => {
    vi.mocked(fetchOrganizationMembers).mockResolvedValue(backendResponse([]));

    const response = await GET(request, params);

    expect(fetchOrganizationMembers).toHaveBeenCalledWith("org-1", "mentor-1");
    expect(response.status).toBe(200);
  });

  it("passes the backend's not found through for an unrelated caller", async () => {
    vi.mocked(fetchOrganizationMembers).mockResolvedValue(
      backendRefusal(404, { message: "Organization not found: org-1" }),
    );

    expect((await GET(request, params)).status).toBe(404);
  });
});
