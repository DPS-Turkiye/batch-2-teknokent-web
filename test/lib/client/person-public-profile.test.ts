import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PersonPublicProfile } from "@/interfaces/person-public-profile";
import { UserRole } from "@/interfaces/session";
import { ClientApiError } from "@/lib/client/api";
import { getPersonPublicProfile } from "@/lib/client/person-public-profile";
import { httpClient } from "@/lib/http-client";
import { createAxiosResponse } from "@test/fixtures/health";

vi.mock("@/lib/http-client", () => ({ httpClient: { get: vi.fn() } }));

const profile: PersonPublicProfile = {
  id: "a/b",
  fullName: "Elif Kaya",
  role: UserRole.Mentee,
  jobTitle: null,
  organizationId: null,
  organizationName: null,
  personalOrganization: false,
  bio: null,
  linkedinUrl: null,
  expertise: [],
};

describe("getPersonPublicProfile", () => {
  beforeEach(() => vi.clearAllMocks());

  it("asks this app's route for the person, with the id encoded", async () => {
    vi.mocked(httpClient.get).mockResolvedValue(
      createAxiosResponse(profile, 200),
    );

    await expect(getPersonPublicProfile("a/b")).resolves.toEqual(profile);
    expect(httpClient.get).toHaveBeenCalledWith(
      "/api/users/a%2Fb/public-profile",
    );
  });

  it("surfaces a 404 as a ClientApiError the page can show", async () => {
    vi.mocked(httpClient.get).mockResolvedValue(
      createAxiosResponse({ message: "User not found" }, 404),
    );

    await expect(getPersonPublicProfile("u1")).rejects.toMatchObject({
      name: ClientApiError.name,
      status: 404,
    });
  });
});
