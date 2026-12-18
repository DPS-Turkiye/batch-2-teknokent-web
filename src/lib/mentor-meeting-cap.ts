import {
  MeetingCapPeriod,
  type MentorMeetingCap,
  type MentorMeetingCapPayload,
} from "@/interfaces/mentor";
import { calendarDay, formatDayMonth } from "@/lib/utils";

/** The same bounds as the backend's check on a mentor's meeting cap. */
export const MEETING_CAP_MIN = 1;
export const MEETING_CAP_MAX = 50;

/** What the mentor is editing: whether a cap is on, its count as typed, and its period. */
export type MeetingCapDraft = {
  on: boolean;
  limit: string;
  period: MeetingCapPeriod;
};

const DEFAULT_LIMIT = 2;
/** Digits only: `Number` would also read "2e1" or "0x10" as a count the mentor did not type. */
const WHOLE_COUNT = /^\d+$/;

/** The form for a saved cap; without one, off with a sensible start for when it is turned on. */
export function meetingCapDraft(
  cap: MentorMeetingCapPayload | null,
): MeetingCapDraft {
  return cap?.limit != null && cap.period != null
    ? { on: true, limit: String(cap.limit), period: cap.period }
    : {
        on: false,
        limit: String(DEFAULT_LIMIT),
        period: MeetingCapPeriod.Week,
      };
}

/** What to send for the form; null while the count is not a whole number within the bounds. */
export function meetingCapPayload(
  draft: MeetingCapDraft,
): MentorMeetingCapPayload | null {
  if (!draft.on) return { limit: null, period: null };
  const typed = draft.limit.trim();
  if (!WHOLE_COUNT.test(typed)) return null;
  const limit = Number(typed);
  if (limit < MEETING_CAP_MIN || limit > MEETING_CAP_MAX) {
    return null;
  }
  return { limit, period: draft.period };
}

/** Whether the form would save something other than what is saved. */
export function meetingCapChanged(
  draft: MeetingCapDraft,
  saved: MentorMeetingCap | null,
) {
  const next = meetingCapPayload(draft);
  if (next === null) return true;
  return (
    next.limit !== (saved?.limit ?? null) ||
    next.period !== (saved?.period ?? null)
  );
}

/** The count one step up or down from what is typed, kept within the bounds. */
export function steppedMeetingCap(limit: string, direction: 1 | -1) {
  const typed = limit.trim();
  const start = WHOLE_COUNT.test(typed) ? Number(typed) : DEFAULT_LIMIT;
  return String(
    Math.min(MEETING_CAP_MAX, Math.max(MEETING_CAP_MIN, start + direction)),
  );
}

/** The anchor of Profilim's "Görüşme tercihleri" card, where a mentor's request settings live. */
export const MEETING_PREFERENCES_ID = "meeting-preferences";

/** "21 Ara" for the first day a full mentor can meet again ("2026-12-21"); null without one or when unreadable. */
export function firstOpenDayLabel(firstOpen: string | null, locale = "tr") {
  if (!firstOpen) return null;
  const day = calendarDay(firstOpen);
  return Number.isNaN(day.getTime()) ? null : formatDayMonth(day, locale);
}
