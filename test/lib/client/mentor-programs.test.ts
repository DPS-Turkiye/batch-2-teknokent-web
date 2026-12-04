import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramMentorStatus } from "@/interfaces/program";
import { backendHttp } from "@/lib/client/backend-http";
import {
  chooseMentorPrograms,
  getMentorProgramApplications,
  getMentorPrograms,
} from "@/lib/client/mentor-programs";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const BEARER = { headers: { Authorization: "Bearer id-token" } };

describe("mentor programs client, on the onboarding token", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads and saves the chosen programs with the Firebase token", async () => {
    vi.mocked(backendHttp.get).mockResolvedValue({ status: 200, data: ["p1"] });
    vi.mocked(backendHttp.put).mockResolvedValue({ status: 200, data: ["p2"] });

    await expect(getMentorPrograms("id-token")).resolves.toEqual(["p1"]);
    await expect(chooseMentorPrograms(["p2"], "id-token")).resolves.toEqual([
      "p2",
    ]);

    expect(backendHttp.get).toHaveBeenCalledWith(
      "/api/onboarding/mentor-programs",
      BEARER,
    );
    expect(backendHttp.put).toHaveBeenCalledWith(
      "/api/onboarding/mentor-programs",
      { programIds: ["p2"] },
      BEARER,
    );
  });

  it("reads each program's decision on the mentor's applications", async () => {
    const applications = [
      {
        programId: "p1",
        programName: "Build",
        status: ProgramMentorStatus.Accepted,
        appliedAt: "2026-12-01T09:00:00Z",
        decidedAt: "2026-12-02T09:00:00Z",
      },
    ];
    vi.mocked(backendHttp.get).mockResolvedValue({
      status: 200,
      data: applications,
    });

    await expect(getMentorProgramApplications("id-token")).resolves.toEqual(
      applications,
    );
    expect(backendHttp.get).toHaveBeenCalledWith(
      "/api/onboarding/mentor-programs/applications",
      BEARER,
    );
  });
});
