import type {
  MentorAvailabilityRule,
  MentorAvailabilitySettings,
  MentorAvailabilitySlot,
  MentorAvailabilityWeek,
  MentorInstantBooking,
  MentorMeetingCap,
  MentorMeetingCapPayload,
  MentorProfile,
  MentorRequestPause,
  UpdateMentorAvailabilitySettingsPayload,
  UpdateMentorProfilePayload,
} from "@/interfaces/mentor";
import { isNotFound, requireSuccess } from "@/lib/client/api";
import {
  backendHttp,
  signedInUserId,
  withToken,
} from "@/lib/client/backend-http";

/** The signed-in mentor's own path under /api/mentors; the backend refuses any other mentor's id. */
async function ownMentorPath(suffix = "", idToken?: string) {
  const mentorId = await signedInUserId(idToken);
  return `/api/mentors/${encodeURIComponent(mentorId)}${suffix}`;
}

export async function getMentorProfile() {
  return requireSuccess(
    await backendHttp.get<MentorProfile>(await ownMentorPath()),
  );
}

export async function updateMentorProfile(
  payload: UpdateMentorProfilePayload,
  idToken?: string,
) {
  return requireSuccess(
    await backendHttp.put<MentorProfile>(
      await ownMentorPath("", idToken),
      payload,
      withToken(idToken),
    ),
  );
}

/** Null while there is nothing to pause: no mentor profile yet, or a backend released before this setting. */
export async function getRequestPause(): Promise<MentorRequestPause | null> {
  try {
    return requireSuccess(
      await backendHttp.get<MentorRequestPause>(
        await ownMentorPath("/request-pause"),
      ),
    );
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function updateRequestPause(payload: MentorRequestPause) {
  return requireSuccess(
    await backendHttp.put<MentorRequestPause>(
      await ownMentorPath("/request-pause"),
      payload,
    ),
  );
}

export async function getMeetingCap(): Promise<MentorMeetingCap | null> {
  try {
    return requireSuccess(
      await backendHttp.get<MentorMeetingCap>(
        await ownMentorPath("/meeting-cap"),
      ),
    );
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function updateMeetingCap(payload: MentorMeetingCapPayload) {
  return requireSuccess(
    await backendHttp.put<MentorMeetingCap>(
      await ownMentorPath("/meeting-cap"),
      payload,
    ),
  );
}

/** Null while there is nothing to switch: no mentor profile yet, or a backend released before this setting. */
export async function getInstantBooking(): Promise<MentorInstantBooking | null> {
  try {
    return requireSuccess(
      await backendHttp.get<MentorInstantBooking>(
        await ownMentorPath("/instant-booking"),
      ),
    );
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function updateInstantBooking(payload: MentorInstantBooking) {
  return requireSuccess(
    await backendHttp.put<MentorInstantBooking>(
      await ownMentorPath("/instant-booking"),
      payload,
    ),
  );
}

export async function getAvailabilityRules() {
  return requireSuccess(
    await backendHttp.get<MentorAvailabilityRule[]>(
      await ownMentorPath("/availability-rules"),
    ),
  );
}

export async function getAvailabilitySettings() {
  return requireSuccess(
    await backendHttp.get<MentorAvailabilitySettings>(
      await ownMentorPath("/availability-settings"),
    ),
  );
}

export async function updateAvailabilitySettings(
  payload: UpdateMentorAvailabilitySettingsPayload,
  idToken?: string,
) {
  return requireSuccess(
    await backendHttp.put<MentorAvailabilitySettings>(
      await ownMentorPath("/availability-settings", idToken),
      payload,
      withToken(idToken),
    ),
  );
}

export async function getAvailabilityWeek() {
  return requireSuccess(
    await backendHttp.get<MentorAvailabilityWeek>(
      await ownMentorPath("/availability-week"),
    ),
  );
}

/** "My times are still right": counts as this week's update, like a change. */
export async function confirmAvailabilityWeek() {
  return requireSuccess(
    await backendHttp.post<MentorAvailabilityWeek>(
      await ownMentorPath("/availability-week/confirm"),
    ),
  );
}

/** Puts this week's prompt away; the times stay as they are. */
export async function dismissAvailabilityWeek() {
  return requireSuccess(
    await backendHttp.post<MentorAvailabilityWeek>(
      await ownMentorPath("/availability-week/dismiss"),
    ),
  );
}

export async function createAvailabilityRule(payload: {
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  slotMinutes: number;
}) {
  return requireSuccess(
    await backendHttp.post<MentorAvailabilityRule>(
      await ownMentorPath("/availability-rules"),
      payload,
    ),
  );
}

export async function deleteAvailabilityRule(ruleId: string) {
  requireSuccess(
    await backendHttp.delete<void>(
      await ownMentorPath(`/availability-rules/${encodeURIComponent(ruleId)}`),
    ),
  );
}

export async function getMentorAvailability() {
  return requireSuccess(
    await backendHttp.get<MentorAvailabilitySlot[]>(
      await ownMentorPath("/availability"),
    ),
  );
}

export async function createAvailabilitySlot(payload: {
  startsAt: string;
  durationMinutes: number;
}) {
  return requireSuccess(
    await backendHttp.post<MentorAvailabilitySlot>(
      await ownMentorPath("/availability"),
      payload,
    ),
  );
}

export async function deleteAvailabilitySlot(slotId: string) {
  requireSuccess(
    await backendHttp.delete<void>(
      await ownMentorPath(`/availability/${encodeURIComponent(slotId)}`),
    ),
  );
}
