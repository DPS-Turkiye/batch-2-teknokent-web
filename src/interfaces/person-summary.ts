import type {
  MeetingCapPeriod,
  MentorEducation,
  MentorExperience,
  MentorLanguage,
  Weekday,
} from "@/interfaces/mentor";
import type { ProgramMentorStatus, ProgramStatus } from "@/interfaces/program";
import type { UserAccountStatus, UserRole } from "@/interfaces/session";

/** Mirrors the backend PersonProgramRelation. */
export enum PersonProgramRelation {
  Mentor = "MENTOR",
  Mentee = "MENTEE",
}

export interface PersonSummaryMentor {
  professionalTitle: string | null;
  company: string | null;
  about: string | null;
  experienceLevel: string | null;
  sectorExperience: string | null;
  startupStages: string | null;
  specialties: string[];
  offerings: string[];
  languages: MentorLanguage[];
  experiences: MentorExperience[];
  educations: MentorEducation[];
  menteeCapacity: number | null;
  /** The mentor turned new requests off; absent until the backend sends it. */
  requestsPaused?: boolean;
  /** The mentor's current week or month of meetings is full; a warning only. Absent until the backend sends it. */
  meetingsFull?: MeetingCapPeriod | null;
  meetingMode: string | null;
  activeMenteeCount: number;
  completedMentorshipCount: number;
  availability: PersonSummaryAvailability;
}

/** A weekly window; times come as "10:00:00". */
export interface PersonSummaryWeeklyWindow {
  dayOfWeek: Weekday;
  startTime: string;
  endTime: string;
}

/** An upcoming day off, as dates only: the mentor's reason is not sent. */
export interface PersonSummaryDayOff {
  startsOn: string;
  endsOn: string;
}

export interface PersonSummaryExtraSlot {
  startsAt: string;
  durationMinutes: number;
}

/** The times a mentor opened for meetings; empty lists when nothing is set. */
export interface PersonSummaryAvailability {
  weekly: PersonSummaryWeeklyWindow[];
  daysOff: PersonSummaryDayOff[];
  extraSlots: PersonSummaryExtraSlot[];
}

export interface PersonSummaryStartup {
  id: string;
  name: string;
  description: string | null;
  website: string | null;
  sector: string | null;
  maturity: string | null;
  problem: string | null;
  solution: string | null;
  fundingStage: string | null;
  foundedYear: number | null;
}

export interface PersonSummaryProgram {
  id: string;
  name: string;
  status: ProgramStatus;
  relation: PersonProgramRelation;
  /** Set on mentor rows only. */
  mentorStatus: ProgramMentorStatus | null;
}

/** GET /api/users/{id}/summary: the admin and coordinator profile page, the only place staff read a phone number. */
export interface PersonSummary {
  id: string;
  fullName: string;
  email: string;
  /** null when the person gave none; absent until the backend sends it. */
  phone?: string | null;
  role: UserRole;
  status: UserAccountStatus;
  jobTitle: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  expertise: string[];
  createdAt: string | null;
  mentor: PersonSummaryMentor | null;
  startup: PersonSummaryStartup | null;
  programs: PersonSummaryProgram[];
}
