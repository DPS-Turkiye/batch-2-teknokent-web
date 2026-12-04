import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";

/** Cancelled, or missed by the startup: it never counts as a meeting that was held. */
export function didNotTakePlace(
  meeting: Pick<MeetingItem, "status" | "noShowAt">,
) {
  return (
    meeting.status === MeetingStatus.Cancelled || Boolean(meeting.noShowAt)
  );
}

/**
 * A session that took place. The mentor's "Görüşme yapıldı" only sets
 * `heldConfirmedAt` and leaves the status SCHEDULED, so that counts as much as
 * COMPLETED does; a cancelled or missed meeting never counts.
 */
export function isHeldMeeting(
  meeting: Pick<MeetingItem, "status" | "noShowAt" | "heldConfirmedAt">,
) {
  if (didNotTakePlace(meeting)) return false;
  return (
    meeting.status === MeetingStatus.Completed ||
    Boolean(meeting.heldConfirmedAt)
  );
}
