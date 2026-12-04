import { MEETING_DURATION_OPTIONS } from "@/interfaces/mentor-onboarding";
import { CALENDAR_MEETING_DURATION_MINUTES } from "@/lib/const";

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
): number {
  return (
    positiveMinutes(slotMinutes) ??
    positiveMinutes(defaultMinutes) ??
    CALENDAR_MEETING_DURATION_MINUTES
  );
}

/** The usual lengths plus the suggested one, so a 15- or 20-minute slot stays selectable. */
export function meetingDurationOptions(suggested: number): number[] {
  const options: number[] = [...MEETING_DURATION_OPTIONS];
  if (!options.includes(suggested)) options.push(suggested);
  return options.sort((a, b) => a - b);
}
