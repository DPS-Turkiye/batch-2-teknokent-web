import type { MentorAvailabilitySlot } from "@/interfaces/mentor";
import { MEETING_DURATION_OPTIONS } from "@/interfaces/mentor-onboarding";
import {
  CALENDAR_MEETING_DURATION_MINUTES,
  MENTORSHIP_MEETING_DURATION_MINUTES,
} from "@/lib/const";

function positiveMinutes(value: number | null | undefined) {
  return value && Number.isInteger(value) && value > 0 ? value : null;
}

/**
 * A new calendar meeting is as long as the free slot the mentor clicked; with no
 * slot it takes the mentor's own default length, and the fixed length only when
 * neither is known yet.
 */
export function newMeetingDurationMinutes(
  slotMinutes: number | null | undefined,
  defaultMinutes: number | null | undefined,
  fallbackMinutes: number = CALENDAR_MEETING_DURATION_MINUTES,
): number {
  return (
    positiveMinutes(slotMinutes) ??
    positiveMinutes(defaultMinutes) ??
    fallbackMinutes
  );
}

/** A meeting booked from a mentorship request: the same rule, with the request meetings' fixed length last. */
export function requestMeetingDurationMinutes(
  slotMinutes: number | null | undefined,
  defaultMinutes: number | null | undefined,
): number {
  return newMeetingDurationMinutes(
    slotMinutes,
    defaultMinutes,
    MENTORSHIP_MEETING_DURATION_MINUTES,
  );
}

/** What a mentee is told a meeting with this mentor lasts: the first free slot's length, else the mentor's default. */
export function mentorMeetingDurationMinutes(
  slots: readonly MentorAvailabilitySlot[],
  defaultMinutes: number | null | undefined,
): number {
  return requestMeetingDurationMinutes(
    slots.find((slot) => !slot.booked)?.durationMinutes,
    defaultMinutes,
  );
}

/** The usual lengths plus the suggested one, so a 15- or 20-minute slot stays selectable. */
export function meetingDurationOptions(suggested: number): number[] {
  const options: number[] = [...MEETING_DURATION_OPTIONS];
  if (!options.includes(suggested)) options.push(suggested);
  return options.sort((a, b) => a - b);
}
