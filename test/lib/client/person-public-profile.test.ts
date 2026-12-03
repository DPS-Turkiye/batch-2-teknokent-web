import { beforeEach, describe, vi } from "vitest";

import { backendHttp } from "@/lib/client/backend-http";
import { getPersonPublicProfile } from "@/lib/client/person-public-profile";
import { itSendsEachClientCall } from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

describe("getPersonPublicProfile", () => {
  beforeEach(() => vi.clearAllMocks());

  itSendsEachClientCall(
    [
      {
        title: "reads the person's public profile by their encoded id",
        call: () => getPersonPublicProfile("a/b"),
        method: "get",
        args: ["/api/users/a%2Fb/public-profile"],
      },
    ],
    backendHttp,
  );
});
