import type {
  CoordinatorMeetingDetail,
  CoordinatorMeetingFilters,
  CoordinatorMeetingList,
} from "@/interfaces/coordinator-meetings";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";
import { meetingListParams } from "@/lib/coordinator-meetings";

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

export async function getCoordinatorMeeting(meetingId: string) {
  return requireSuccess(
    await backendHttp.get<CoordinatorMeetingDetail>(
      `${BASE}/${encodeURIComponent(meetingId)}`,
    ),
  );
}
