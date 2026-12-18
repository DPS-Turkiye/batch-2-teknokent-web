import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  InstantBookingRefusal,
  type InstantBookingPayload,
  type MentorAvailabilitySlot,
} from "@/interfaces/mentor";
import { ClientApiError } from "@/lib/client/api";
import {
  supportAreaForNeedTopic,
  type MentorRequestNeedTopicId,
} from "@/lib/mentor-request-need";

/** An open time is booked outright at least this far ahead; the backend refuses anything sooner. */
export const INSTANT_BOOKING_LEAD_MS = 24 * 60 * 60 * 1000;
export const INSTANT_BOOKING_NOTE_MAX = 500;
export const INSTANT_BOOKING_TOPIC_MAX = 255;

/** What the startup fills in before booking: a topic from the request form's list, and a note. */
export type InstantBookingDraft = {
  topicId: MentorRequestNeedTopicId;
  /** The startup's own few words, for the "other" topic. */
  otherSummary: string;
  note: string;
};

export enum InstantBookingIssue {
  Topic = "topic",
  Note = "note",
  NoteTooLong = "noteTooLong",
}

export function isInstantBookable(slot: MentorAvailabilitySlot, now: Date) {
  return (
    !slot.booked &&
    new Date(slot.startsAt).getTime() - now.getTime() >= INSTANT_BOOKING_LEAD_MS
  );
}

/** The startup's soonest booking with the mentor that has not started yet; a startup holds one at a time. */
export function upcomingInstantBooking(
  meetings: readonly MeetingItem[],
  mentorId: string,
  now: Date,
): MeetingItem | null {
  return (
    meetings
      .filter(
        (meeting) =>
          meeting.instantBooking === true &&
          meeting.mentorId === mentorId &&
          meeting.status === MeetingStatus.Scheduled &&
          new Date(meeting.scheduledAt).getTime() > now.getTime(),
      )
      .sort(
        (left, right) =>
          new Date(left.scheduledAt).getTime() -
          new Date(right.scheduledAt).getTime(),
      )[0] ?? null
  );
}

/** The topic as the mentor reads it: the request form's support area, or the startup's own words. */
export function instantBookingTopic(draft: InstantBookingDraft) {
  return draft.topicId === "other"
    ? draft.otherSummary.trim()
    : supportAreaForNeedTopic(draft.topicId);
}

/** What keeps the draft from being sent, the first one only; null when it can go. */
export function instantBookingIssue(
  draft: InstantBookingDraft,
): InstantBookingIssue | null {
  const topic = instantBookingTopic(draft);
  if (!topic || topic.length > INSTANT_BOOKING_TOPIC_MAX) {
    return InstantBookingIssue.Topic;
  }
  const note = draft.note.trim();
  if (!note) return InstantBookingIssue.Note;
  if (note.length > INSTANT_BOOKING_NOTE_MAX) {
    return InstantBookingIssue.NoteTooLong;
  }
  return null;
}

export function instantBookingPayload(
  slotId: string,
  draft: InstantBookingDraft,
): InstantBookingPayload | null {
  if (instantBookingIssue(draft) !== null) return null;
  return {
    slotId,
    topic: instantBookingTopic(draft),
    note: draft.note.trim(),
  };
}

/** Which of its booking rules the backend named in refusing; null for any other failure. */
export function instantBookingRefusal(
  error: unknown,
): InstantBookingRefusal | null {
  if (!(error instanceof ClientApiError)) return null;
  return (
    Object.values(InstantBookingRefusal).find(
      (refusal) => refusal === error.code,
    ) ?? null
  );
}
