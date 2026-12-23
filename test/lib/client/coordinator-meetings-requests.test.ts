import { beforeEach, describe, expect, it, vi } from "vitest";

import { MeetingListStatus } from "@/interfaces/coordinator-meetings";
import { backendHttp } from "@/lib/client/backend-http";
import {
  downloadCoordinatorMeetings,
  getCoordinatorMeeting,
  getCoordinatorMeetings,
} from "@/lib/client/coordinator-meetings";
import { downloadBackendFile } from "@/lib/client/download";
import { EMPTY_MEETING_FILTERS } from "@/lib/coordinator-meetings";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

vi.mock("@/lib/client/download", () => ({ downloadBackendFile: vi.fn() }));

const calls: ClientCall[] = [
  {
    title: "getCoordinatorMeetings leaves the range to the backend at first",
    call: () => getCoordinatorMeetings(EMPTY_MEETING_FILTERS),
    method: "get",
    args: ["/api/coordinator/meetings", { params: { page: 0, size: 25 } }],
  },
  {
    title: "getCoordinatorMeetings sends the chosen filters",
    call: () =>
      getCoordinatorMeetings({
        ...EMPTY_MEETING_FILTERS,
        from: "2026-11-01",
        to: "2026-11-30",
        status: MeetingListStatus.Cancelled,
        page: 1,
      }),
    method: "get",
    args: [
      "/api/coordinator/meetings",
      {
        params: {
          page: 1,
          size: 25,
          from: "2026-11-01",
          to: "2026-11-30",
          status: "CANCELLED",
        },
      },
    ],
  },
  {
    title: "getCoordinatorMeeting reads one meeting by its encoded id",
    call: () => getCoordinatorMeeting("meeting/1"),
    method: "get",
    args: ["/api/coordinator/meetings/meeting%2F1"],
  },
];

describe("coordinator meetings client", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  itSendsEachClientCall(calls, backendHttp);

  it("asks for the Excel with the filters but no page", async () => {
    await downloadCoordinatorMeetings({
      ...EMPTY_MEETING_FILTERS,
      from: "2026-11-01",
      to: "2026-11-30",
      programId: "program-1",
      page: 3,
    });

    expect(downloadBackendFile).toHaveBeenCalledWith(
      "/api/coordinator/meetings/export",
      { from: "2026-11-01", to: "2026-11-30", programId: "program-1" },
      "gorusme-listesi-2026-11-01-2026-11-30.xlsx",
    );
  });
});
