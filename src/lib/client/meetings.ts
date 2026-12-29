import type {
  CancelMeetingPayload,
  CreateMeetingBatch,
  CreateMeetingRecipient,
  MeetingItem,
  MeetingPreview,
  MeetingRemoval,
  MeetingStatus,
} from "@/interfaces/meeting";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

/**
 * The caller's meetings on their primary side: their own as a mentor, or their team's. The backend takes both
 * from the session.
 */
export async function getMeetings() {
  return requireSuccess(await backendHttp.get<MeetingItem[]>("/api/meetings"));
}

/** A meeting of the caller's own team, without a mentor. */
export async function postMeeting(payload: Record<string, unknown>) {
  return requireSuccess(
    await backendHttp.post<MeetingItem>("/api/meetings", payload),
  );
}

/** Counts who a session would reach and tells which mentors are booked then; saves nothing. */
export async function postMeetingPreview(payload: {
  scheduledAt: string;
  durationMinutes: number;
  recipients: CreateMeetingRecipient[];
}) {
  return requireSuccess(
    await backendHttp.post<MeetingPreview>("/api/meetings/preview", payload),
  );
}

/**
 * The signed-in mentor's session with every team in it, in one call: the backend saves all of it or none, and copies
 * it only to the mentors named in `copyToMentorIds`.
 */
export async function postMeetingBatch(batch: CreateMeetingBatch) {
  return requireSuccess(
    await backendHttp.post<MeetingItem[]>("/api/meetings/batch", batch),
  );
}

export type UpdateMeetingPayload = {
  notes?: string;
  outcomes?: string;
  status?: MeetingStatus;
  transcriptBotDispatched?: boolean;
  /** Only for a meeting that has none and is about to start (`canAddMeetLink`); refused otherwise. */
  meetLink?: string;
  transcribeRequested?: boolean;
};

export type MeetingFeedbackPayload = {
  ratings: number[];
  benefits: string[];
};

export type MeetingFeedbackItem = {
  id: string;
  meetingId: string;
  authorId: string;
  ratings: number[];
  benefits: string[];
  createdAt: string;
};

/** Which of these meetings the signed-in user has already rated. */
export async function getRatedMeetingIds(meetingIds: string[]) {
  const response = await backendHttp.get<string[]>("/api/meetings/feedback", {
    params: { meetingIds: meetingIds.join(",") },
  });
  return requireSuccess(response);
}

export async function getMeetingFeedback(meetingId: string) {
  const response = await backendHttp.get<MeetingFeedbackItem>(
    `/api/meetings/${encodeURIComponent(meetingId)}/feedback`,
  );
  // Not rated yet: 204 from the backend, 404 from releases before it.
  if (response.status === 204 || response.status === 404) return null;
  return requireSuccess(response);
}

export async function postMeetingFeedback(
  meetingId: string,
  payload: MeetingFeedbackPayload,
) {
  return requireSuccess(
    await backendHttp.post<MeetingFeedbackItem>(
      `/api/meetings/${encodeURIComponent(meetingId)}/feedback`,
      payload,
    ),
  );
}

export async function updateMeeting(id: string, payload: UpdateMeetingPayload) {
  return requireSuccess(
    await backendHttp.patch<MeetingItem>(
      `/api/meetings/${encodeURIComponent(id)}`,
      payload,
    ),
  );
}

export async function setMeetingHeld(id: string, held: boolean) {
  const url = `/api/meetings/${encodeURIComponent(id)}/held`;
  return requireSuccess(
    held
      ? await backendHttp.post<MeetingItem>(url)
      : await backendHttp.delete<MeetingItem>(url),
  );
}

/**
 * The mentor is done with the meeting: the backend sends its recording bot
 * away and stores the transcript and report. Safe to repeat.
 */
export async function finishMeetingRecording(id: string) {
  requireSuccess(
    await backendHttp.post<null>(
      `/api/meetings/${encodeURIComponent(id)}/recording/finish`,
    ),
  );
}

export async function markMeetingNoShow(id: string, note: string) {
  return requireSuccess(
    await backendHttp.post<MeetingItem>(
      `/api/meetings/${encodeURIComponent(id)}/no-show`,
      { note },
    ),
  );
}

export async function clearMeetingNoShow(id: string) {
  return requireSuccess(
    await backendHttp.delete<MeetingItem>(
      `/api/meetings/${encodeURIComponent(id)}/no-show`,
    ),
  );
}

export async function getMeetingRoom(id: string) {
  return requireSuccess(
    await backendHttp.get<MeetingItem[]>(
      `/api/meetings/${encodeURIComponent(id)}/room`,
    ),
  );
}

export async function postMeetingGuest(
  id: string,
  payload: { organizationId?: string; mentorId?: string; programId?: string },
) {
  return requireSuccess(
    await backendHttp.post<MeetingItem>(
      `/api/meetings/${encodeURIComponent(id)}/guests`,
      payload,
    ),
  );
}

/** Cancels a meeting that has not started; it stays on record, and the other side is told. */
export async function cancelMeeting(id: string, payload: CancelMeetingPayload) {
  return requireSuccess(
    await backendHttp.post<MeetingItem>(
      `/api/meetings/${encodeURIComponent(id)}/cancel`,
      payload,
    ),
  );
}

/** What cancelling this meeting would take off the calendars for the caller; changes nothing. */
export async function getMeetingRemoval(id: string) {
  return requireSuccess(
    await backendHttp.get<MeetingRemoval>(
      `/api/meetings/${encodeURIComponent(id)}/removal`,
    ),
  );
}

export async function deleteMeeting(id: string) {
  requireSuccess(
    await backendHttp.delete<void>(`/api/meetings/${encodeURIComponent(id)}`),
  );
}
