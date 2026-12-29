import { MeetingStatus } from "@/interfaces/meeting";
import type { LogMeetingPayload } from "@/lib/client/mentor-requests";
import {
  preferredSlotStartsAt,
  type PreferredSlot,
} from "@/lib/mentor-availability-days";

/** Why the time a mentor enters for an accepted request cannot be booked yet. */
export enum PlanMeetingIssue {
  Incomplete = "incomplete",
  Past = "past",
}

/**
 * Null when the time can be booked. Unlike a proposal, there is no 4-hour lead: the mentor books a time already
 * agreed with the team, which may be later today.
 */
export function planMeetingIssue(
  slot: PreferredSlot,
  now: Date,
): PlanMeetingIssue | null {
  const startsAt = preferredSlotStartsAt(slot);
  if (!startsAt) return PlanMeetingIssue.Incomplete;
  return Date.parse(startsAt) <= now.getTime() ? PlanMeetingIssue.Past : null;
}

/**
 * The meeting to log on an accepted request that has none, at the mentor's own meeting length, or null while the
 * time is not bookable.
 */
export function planMeetingPayload(
  slot: PreferredSlot,
  transcribeRequested: boolean,
  now: Date,
  durationMinutes: number,
): LogMeetingPayload | null {
  const startsAt = preferredSlotStartsAt(slot);
  if (!startsAt || planMeetingIssue(slot, now)) return null;
  return {
    scheduledAt: startsAt,
    durationMinutes,
    status: MeetingStatus.Scheduled,
    transcribeRequested,
  };
}
