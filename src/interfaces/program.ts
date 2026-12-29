import type { ProgramInstitution } from "@/interfaces/program-institution";

export enum ProgramMentorStatus {
  Pending = "PENDING",
  Accepted = "ACCEPTED",
  Rejected = "REJECTED",
}

/** A program the mentor asked to join or belongs to, with that program coordinator's decision so far. */
export interface MentorProgramApplication {
  programId: string;
  programName: string;
  status: ProgramMentorStatus;
  appliedAt: string;
  decidedAt: string | null;
}

export enum ProgramMentorInvitedBy {
  Coordinator = "COORDINATOR",
  Mentor = "MENTOR",
}

export enum ProgramStatus {
  Draft = "DRAFT",
  Active = "ACTIVE",
  Completed = "COMPLETED",
}

/** Mirrors the backend ProgramType; decides which tabs and structures a program has. */
export enum ProgramType {
  StartupMentoring = "STARTUP_MENTORING",
  PeerMentoring = "PEER_MENTORING",
  OfficeHours = "OFFICE_HOURS",
}

export type ProgramStartup = {
  id: string;
  name: string;
  description?: string | null;
};

export type ProgramMemberSummary = {
  id: string;
  fullName: string;
  jobTitle: string | null;
  founder: boolean;
};

export type ProgramStartupRoster = {
  id: string;
  name: string;
  description?: string | null;
  members: ProgramMemberSummary[];
};

export type ProgramMentor = {
  mentorId: string;
  fullName: string;
  /** Null unless the caller runs the program, or on the caller's own row in their programs list; always null on the program page for its mentors and startups. */
  email: string | null;
  status: ProgramMentorStatus;
  invitedBy: ProgramMentorInvitedBy;
  createdAt: string;
  role?: string | null;
};

export type Program = {
  id: string;
  name: string;
  coordinatorId: string;
  coordinatorName: string;
  createdAt: string;
  status: ProgramStatus;
  startups: ProgramStartup[];
  mentors: ProgramMentor[];
};

export type ProgramDetail = {
  id: string;
  name: string;
  coordinatorId: string;
  coordinatorName: string;
  createdAt: string;
  /** The institution that runs it; null on an older backend, shown as before. */
  institution: ProgramInstitution | null;
  startups: ProgramStartupRoster[];
  mentors: ProgramMentor[];
};

export type ProgramInvitation = {
  programId: string;
  programName: string;
  coordinatorId: string;
  coordinatorName: string;
  createdAt: string;
};

export type OrganizationProgram = {
  id: string;
  name: string;
  coordinatorName: string;
  /** Students who joined as a team of one, so mentee screens drop the startup pages and wording. */
  individualMentees: boolean;
  status: ProgramStatus;
};

export type OrganizationPrograms = {
  programs: OrganizationProgram[];
  activeProgramId: string | null;
};

export type ProgramName = {
  id: string;
  name: string;
  /** Students join as a team of one, so signup skips the startup questions. */
  individualMentees: boolean;
};

/** Whether the signed-in address may join a program; `message` says why not. */
export type ProgramEligibility = {
  eligible: boolean;
  message: string | null;
};
