import type {
  CoordinatorMeetingDetail,
  CoordinatorMeetingFilters,
  CoordinatorMeetingList,
} from "@/interfaces/coordinator-meetings";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { downloadBackendFile } from "@/lib/client/download";
import {
  meetingFilterParams,
  meetingListParams,
} from "@/lib/coordinator-meetings";

const BASE = "/api/coordinator/meetings";

export async function getCoordinatorMeetings(
  filters: CoordinatorMeetingFilters,
) {
  return requireSuccess(
    await backendHttp.get<CoordinatorMeetingList>(BASE, {
      params: meetingListParams(filters),
    }),
  );
}

/** Every meeting the filters match, all pages, as an Excel file. */
export async function downloadCoordinatorMeetings(
  filters: CoordinatorMeetingFilters,
) {
  await downloadBackendFile(
    `${BASE}/export`,
    meetingFilterParams(filters),
    `gorusme-listesi-${filters.from}-${filters.to}.xlsx`,
  );
}

export async function getCoordinatorMeeting(meetingId: string) {
  return requireSuccess(
    await backendHttp.get<CoordinatorMeetingDetail>(
      `${BASE}/${encodeURIComponent(meetingId)}`,
    ),
  );
}
