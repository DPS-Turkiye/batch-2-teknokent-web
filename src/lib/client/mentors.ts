import type { MeetingItem } from "@/interfaces/meeting";
import type { InstantBookingPayload, MentorProfile } from "@/interfaces/mentor";
import type { MentorRating } from "@/interfaces/mentor-rating";
import { requireSuccess } from "@/lib/client/api";
import { backendHttp } from "@/lib/client/backend-http";

export async function getMentors() {
  return requireSuccess(await backendHttp.get<MentorProfile[]>("/api/mentors"));
}

export async function getMentorRating(mentorId: string) {
  return requireSuccess(
    await backendHttp.get<MentorRating>(
      `/api/mentors/${encodeURIComponent(mentorId)}/rating`,
    ),
  );
}

/** Books one of the mentor's open times for the caller's startup; the meeting comes back confirmed. */
export async function bookMentorSlot(
  mentorId: string,
  payload: InstantBookingPayload,
) {
  return requireSuccess(
    await backendHttp.post<MeetingItem>(
      `/api/mentors/${encodeURIComponent(mentorId)}/instant-bookings`,
      payload,
    ),
  );
}
