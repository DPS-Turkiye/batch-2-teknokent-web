import {
  MeetingCancelCategory,
  MeetingStatus,
  type CancelMeetingPayload,
  type MeetingItem,
} from "@/interfaces/meeting";

/** The categories in the order the cancel form lists them; "Other" last. */
export const MEETING_CANCEL_CATEGORIES: readonly MeetingCancelCategory[] = [
  MeetingCancelCategory.ScheduleConflict,
  MeetingCancelCategory.Illness,
  MeetingCancelCategory.Emergency,
  MeetingCancelCategory.NoLongerNeeded,
  MeetingCancelCategory.Other,
];

/** The backend keeps at most this many characters of the note. */
export const MEETING_CANCEL_NOTE_MAX = 500;

/**
 * A planned meeting that has not started may be cancelled; one that has started goes through held or no-show
 * instead. The backend checks the same, and who may cancel.
 */
export function isCancellableMeeting(
  meeting: Pick<MeetingItem, "status" | "scheduledAt">,
  now = new Date(),
) {
  const startMs = new Date(meeting.scheduledAt).getTime();
  return (
    meeting.status === MeetingStatus.Scheduled &&
    Number.isFinite(startMs) &&
    startMs > now.getTime()
  );
}

/** The payload for the cancel action, or null until a category is chosen. A blank note is left out. */
export function cancelMeetingPayload(
  category: MeetingCancelCategory | null,
  note: string,
): CancelMeetingPayload | null {
  if (!category) return null;
  const trimmed = note.trim();
  return trimmed ? { category, note: trimmed } : { category };
}
