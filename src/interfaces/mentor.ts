import type { ProgramStatus } from "@/interfaces/program";

export interface MentorEvidence {
  category: string;
  claim: string;
  quote: string;
  sourcePage: number | null;
  profileVersion: string;
}

export interface MentorExperience {
  title: string;
  organization: string | null;
  period: string | null;
  summary: string | null;
}

export interface MentorEducation {
  school: string;
  degree: string | null;
  period: string | null;
}

/** An editable school; blanks are sent as empty strings and stored as null. */
export type MentorEducationInput = {
  school: string;
  degree: string;
  period: string;
};

export const MAX_EDUCATIONS = 5;

/** An editable past role; blanks are sent as empty strings and stored as null. */
export type MentorExperienceInput = {
  title: string;
  organization: string;
  period: string;
  summary: string;
};

export enum MeetingFrequency {
  Weekly = "WEEKLY",
  Biweekly = "BIWEEKLY",
  Monthly = "MONTHLY",
  AsNeeded = "AS_NEEDED",
}

export enum PrepFileRequirement {
  Required = "REQUIRED",
  Optional = "OPTIONAL",
  NotNeeded = "NOT_NEEDED",
}

export enum MentorLanguage {
  Turkish = "TURKISH",
  English = "ENGLISH",
  German = "GERMAN",
  French = "FRENCH",
  Spanish = "SPANISH",
  Arabic = "ARABIC",
  Russian = "RUSSIAN",
}

/** A program the mentor has joined, with the mentor's own role in it. */
export interface MentorProgram {
  id: string;
  name: string;
  status: ProgramStatus;
  role: string | null;
}

export type MentorProgramRoleInput = { programId: string; role: string };

/** Why a mentor takes no new request from the caller's startup; also the key of the texts that say so. */
export enum MentorRequestBlock {
  /** At their mentee limit. */
  Full = "FULL",
  /** Turned new requests off themselves. */
  Paused = "PAUSED",
  /** The week or month of the time asked for already holds as many meetings as their cap. */
  MeetingCap = "MEETING_CAP",
}

/** Whether the signed-in mentor turned new requests off; a save sends and answers the same. */
export type MentorRequestPause = { paused: boolean };

/** The stretch of time a mentor's meeting cap counts over, in Turkey time; a week starts on Monday. */
export enum MeetingCapPeriod {
  Week = "WEEK",
  Month = "MONTH",
}

/** At most `limit` meetings each `period`; both null for no cap. */
export type MentorMeetingCapPayload = {
  limit: number | null;
  period: MeetingCapPeriod | null;
};

/** The signed-in mentor's cap, with the meetings the current period already holds. */
export type MentorMeetingCap = MentorMeetingCapPayload & { used: number };

/** Whether the signed-in mentor lets startups book their open times outright; a save sends and answers the same. */
export type MentorInstantBooking = { enabled: boolean };

/** A startup member's booking of one of a mentor's open times; the startup is the caller's own. */
export type InstantBookingPayload = {
  slotId: string;
  /** What the meeting is about, as the request form names it. */
  topic: string;
  /** A short note for the mentor, at most 500 characters. */
  note: string;
};

/** The backend's codes for a booking it refuses; the pause, mentee limit and meeting cap have their own. */
export enum InstantBookingRefusal {
  /** The mentor turned instant booking off. */
  Off = "INSTANT_BOOKING_OFF",
  /** The time is less than 24 hours away. */
  TooSoon = "INSTANT_BOOKING_TOO_SOON",
  /** The startup already holds an upcoming booking with this mentor. */
  Held = "INSTANT_BOOKING_HELD",
}

/** A mentor whose current week or month is full, and the first day a startup can meet them again. */
export type MentorMeetingsFull = {
  period: MeetingCapPeriod;
  /** A calendar day ("2026-12-21"); null when none is in sight. */
  firstOpen: string | null;
};

export interface MentorProfile {
  id: string;
  fullName: string;
  /** Only for the mentor, admins and the coordinators of the mentor's programs; null for everyone else. */
  email: string | null;
  initials: string;
  professionalTitle: string;
  company: string;
  availabilityLabel: string;
  responseTimeLabel: string;
  meetingMode: string;
  communicationPreference: string;
  mentoringStyle: string;
  fitLabel: string;
  experienceLevel: string;
  sectorExperience: string;
  startupStages: string;
  specialties: string[];
  recommendationReasons: string[];
  recommendationEvidence: MentorEvidence[];
  menteeCapacity?: number | null;
  about?: string;
  defaultMeetingDurationMinutes?: number;
  meetingBufferMinutes?: number;
  meetingFrequency?: MeetingFrequency | null;
  prepFileRequirement?: PrepFileRequirement | null;
  languages?: MentorLanguage[];
  offerings?: string[];
  activeMenteeCount?: number;
  completedMentorshipCount?: number;
  programNames?: string[];
  programs?: MentorProgram[];
  experiences?: MentorExperience[];
  educations?: MentorEducation[];
  /** Student mentors (İŞKUR) only; absent for everyone else. */
  studentProfile?: StudentProfile | null;
  /** For a mentee: set while the mentor takes no new request from their startup. */
  requestBlock?: MentorRequestBlock | null;
  /** For a mentee: set while the mentor's current week or month of meetings is full. */
  meetingsFull?: MentorMeetingsFull | null;
  /** Startups may book the mentor's open times outright; absent from a backend released before it. */
  instantBooking?: boolean;
}

/** A student mentor's studies, shown to mentees. */
export type StudentProfile = {
  department: string | null;
  studyYear: string | null;
  strongCourses: string[];
  projects: string[];
  erasmus: string | null;
};

export type UpdateMentorProfilePayload = Pick<
  MentorProfile,
  | "professionalTitle"
  | "company"
  | "availabilityLabel"
  | "responseTimeLabel"
  | "meetingMode"
  | "communicationPreference"
  | "mentoringStyle"
  | "fitLabel"
  | "experienceLevel"
  | "sectorExperience"
  | "startupStages"
  | "specialties"
> & {
  // Left out, the backend keeps what the mentor saved before.
  menteeCapacity?: number | null;
  experiences?: MentorExperienceInput[];
  educations?: MentorEducationInput[];
  about?: string;
  meetingFrequency?: MeetingFrequency | null;
  prepFileRequirement?: PrepFileRequirement | null;
  languages?: MentorLanguage[];
  programRoles?: MentorProgramRoleInput[];
  offerings?: string[];
  studentProfile?: StudentProfile;
};

export enum Weekday {
  Monday = "MONDAY",
  Tuesday = "TUESDAY",
  Wednesday = "WEDNESDAY",
  Thursday = "THURSDAY",
  Friday = "FRIDAY",
  Saturday = "SATURDAY",
  Sunday = "SUNDAY",
}

export const WEEKDAY_ORDER: Weekday[] = [
  Weekday.Monday,
  Weekday.Tuesday,
  Weekday.Wednesday,
  Weekday.Thursday,
  Weekday.Friday,
  Weekday.Saturday,
  Weekday.Sunday,
];

export interface MentorAvailabilityRule {
  id: string;
  dayOfWeek: Weekday;
  startTime: string;
  endTime: string;
  slotMinutes: number;
}

export interface MentorAvailabilitySlot {
  id: string;
  startsAt: string;
  durationMinutes: number;
  booked: boolean;
}

export interface MentorAvailabilityException {
  id?: string;
  startsOn: string;
  endsOn: string;
  reason: string | null;
}

export interface MentorAvailabilitySettings {
  rules: MentorAvailabilityRule[];
  exceptions: MentorAvailabilityException[];
  /** Null until the mentor sets one; left out of a save, the saved value stays. */
  menteeCapacity: number | null;
  defaultMeetingDurationMinutes: number;
  meetingBufferMinutes: number;
}

/**
 * This week's availability check for the signed-in mentor (Monday to Sunday, Istanbul time): when they last changed
 * or confirmed their times in it, when they put the prompt away, and whether the backend wants them asked now.
 */
export interface MentorAvailabilityWeek {
  weekStart: string;
  weekEnd: string;
  confirmedAt: string | null;
  dismissedAt: string | null;
  promptDue: boolean;
}

export type UpdateMentorAvailabilitySettingsPayload = Omit<
  MentorAvailabilitySettings,
  "rules"
> & {
  rules: Omit<MentorAvailabilityRule, "id">[];
};
