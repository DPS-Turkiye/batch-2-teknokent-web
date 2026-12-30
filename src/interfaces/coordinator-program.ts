import type { NewCoordinatorInput } from "@/interfaces/admin-coordinator";
import type { CoordinatorMentorship } from "@/interfaces/coordinator-mentorship";
import type { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import type { ProgramStatus, ProgramType } from "@/interfaces/program";
import type { ProgramInstitution } from "@/interfaces/program-institution";
import type { DocumentKind } from "@/interfaces/startup-document";
import type { TaskCompletion } from "@/interfaces/task-completion";

export enum ProgramLifecycle {
  Draft = "DRAFT",
  Upcoming = "UPCOMING",
  Active = "ACTIVE",
  Completed = "COMPLETED",
}

export type ProgramPhase = {
  id: string;
  name: string;
  position: number;
  startDate: string | null;
  endDate: string | null;
  /** "Problem doğrulama raporu · 12 kullanıcı görüşmesi"; shown in the team's progress. */
  expectedOutput?: string | null;
};

/** The file a program's plan was read from: a weekly program, or an older syllabus (`kind` tells which). */
export type ProgramSyllabus = {
  id: string;
  filename: string;
  sizeBytes: number;
  uploadedAt: string;
  kind: DocumentKind;
};

/** A program as its coordinator sees it (`GET /api/coordinator/programs`). */
export type CoordinatorProgram = {
  id: string;
  name: string;
  status: ProgramStatus;
  lifecycle: ProgramLifecycle;
  type: ProgramType;
  /** Each mentee joins as a team of one (İŞKUR), so screens say "katılımcılar" instead of "takımlar". */
  individualMentees: boolean;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  coordinatorId: string;
  coordinatorName: string | null;
  teamCount: number;
  mentorCount: number;
  pendingMentorCount: number;
  activeMentorshipCount: number;
  riskyMentorshipCount: number;
  awaitingMatchCount: number;
  oldestAwaitingMatchDays: number | null;
  currentPhase: ProgramPhase | null;
  phases: ProgramPhase[];
  currentWeek: number | null;
  totalWeeks: number | null;
  /** The institution that runs it; null on an older backend, shown as before. */
  institution: ProgramInstitution | null;
};

export enum ProgramEventKind {
  Event = "EVENT",
  Deadline = "DEADLINE",
}

export type ProgramEvent = {
  id: string;
  programId: string;
  title: string;
  kind: ProgramEventKind;
  startsAt: string;
  endsAt: string | null;
  description: string | null;
};

/**
 * What a program entry in a member's calendar is: the program's own event or deadline, a session of its weekly plan
 * (a lesson, a workshop, a visit) or a special day of the plan (a bootcamp, a demo day).
 */
export enum ProgramCalendarEntryKind {
  Event = "EVENT",
  Deadline = "DEADLINE",
  Session = "SESSION",
  SpecialDay = "SPECIAL_DAY",
}

/**
 * A calendar entry's weekly-plan details: a session has `week` and `weekTitle`, a special day has neither. `speaker`
 * is the week's "Konuşmacı" line, on the lesson only; `allDay` when the plan prints no time.
 */
export type ProgramCalendarPlanItem = {
  week: number | null;
  weekTitle: string | null;
  place: string | null;
  speaker: string | null;
  details: string[];
  allDay: boolean;
};

/**
 * A program entry as a startup or mentor of the program sees it (`GET /api/programs/events`). The backend sends a
 * session only once its week has begun; `plan` is set for a session or special day.
 */
export type MemberProgramEvent = {
  id: string;
  programId: string;
  programName: string | null;
  title: string;
  kind: ProgramCalendarEntryKind;
  startsAt: string;
  endsAt: string | null;
  description: string | null;
  plan: ProgramCalendarPlanItem | null;
};

export type CreateProgramEventInput = {
  title: string;
  kind: ProgramEventKind;
  startsAt: string;
  endsAt: string | null;
  description: string | null;
};

export type CoordinatorRef = {
  id: string;
  fullName: string;
  /** The coordinator who created the program; the others were added to it. */
  owner: boolean;
};

export type ProgramRules = {
  meetingFrequencyDays: number;
  staleAfterDays: number;
  meetingNoteRequired: boolean;
  autoMatchSuggestions: boolean;
  defaultMentorCapacity: number;
  communicationGapDays: number;
  bottleneckFlagDays: number;
  /** Lowercase, no "@" (metu.edu.tr); null lets any address join. */
  eligibleEmailDomain: string | null;
  /** Only addresses on the program's list may join (İŞKUR). */
  rosterOnly: boolean;
  /** Each mentee joins as a team of one, without creating a startup. */
  individualMentees: boolean;
  /** Attendance is taken by session QR codes; off means no codes and no check-ins. */
  attendanceEnabled: boolean;
  /** Mentors carry the program's labels; off hides them everywhere but keeps them. */
  mentorLabelsEnabled: boolean;
};

/** One address on a roster-only program's list; `registered` once an account uses it. */
export type ProgramEligibleEmail = {
  id: string;
  email: string;
  addedAt: string;
  registered: boolean;
};

/** One program in full (`GET /api/coordinator/programs/{id}`): Genel Bakış and Program Ayarları. */
export type CoordinatorProgramDetail = {
  program: CoordinatorProgram;
  rules: ProgramRules;
  health: {
    healthy: number;
    followUp: number;
    risky: number;
    riskyTopics: { title: string; teams: number }[];
  };
  awaitingTeams: {
    organizationId: string;
    name: string;
    waitingDays: number;
  }[];
  upcomingEvents: ProgramEvent[];
  teams: { mentored: number; awaitingMatch: number };
  mentors: {
    withCapacity: number;
    full: number;
    idle: number;
    pending: number;
  };
  coordinators: CoordinatorRef[];
  missingNoteMeetings: number;
  syllabus: ProgramSyllabus | null;
  /** Everything Onaylar lists as waiting: applicants, mentor applications, startups and team changes. */
  pendingApprovalCount: number;
  /** Ended mentorships count too. Absent until the backend sends it. */
  tasks?: TaskCompletion;
};

export type UpdateProgramDetailsInput = {
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  meetingFrequencyDays: number;
  staleAfterDays: number;
  meetingNoteRequired: boolean;
  autoMatchSuggestions: boolean;
  /** Omitted keeps the saved value. */
  defaultMentorCapacity?: number | undefined;
  communicationGapDays?: number | undefined;
  bottleneckFlagDays?: number | undefined;
  /** An empty string clears the domain. */
  eligibleEmailDomain?: string | null | undefined;
  rosterOnly?: boolean | undefined;
  individualMentees?: boolean | undefined;
  attendanceEnabled?: boolean | undefined;
  mentorLabelsEnabled?: boolean | undefined;
};

export type ProgramPhaseInput = {
  /** A saved phase sent back with its id keeps it, so Süreç assignments stay linked; a new one has none. */
  id?: string | null;
  name: string;
  startDate: string | null;
  endDate: string | null;
  expectedOutput?: string | null;
};

/** WAITING: the code was handed out but the team lead has not signed up with it yet. */
export enum TeamJoinStatus {
  Waiting = "WAITING",
  Joined = "JOINED",
}

/** One row of the program's Takımlar tab (`GET /api/coordinator/programs/{id}/teams`). */
export type ProgramTeam = {
  inviteId: string | null;
  organizationId: string | null;
  name: string;
  status: TeamJoinStatus;
  leadName: string | null;
  leadEmail: string | null;
  code: string | null;
  invitedAt: string | null;
  joinedAt: string | null;
  memberCount: number;
  codeSentAt: string | null;
  /** SES refused the last code email; the team shows under "Sorunlu". */
  codeSendFailed: boolean;
};

export type TeamInviteInput = { teamName: string; leadEmail: string };

/** Who to add to an existing program: an approved coordinator, or an email to invite. */
export type ProgramCoordinatorTarget =
  { userId: string } | { invite: NewCoordinatorInput };

/** The admin's "Yeni Program Oluştur", sent in one request; the program starts as a draft. */
export type CreateProgramInput = {
  type: ProgramType;
  /** Null puts the program under the default institution, ODTÜ Teknokent. */
  institutionId: string | null;
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  coordinatorIds: string[];
  /** Emails with no account yet: the backend opens a coordinator account and mails a password link. */
  newCoordinators: NewCoordinatorInput[];
  defaultMentorCapacity?: number | undefined;
  meetingFrequencyDays?: number | undefined;
  communicationGapDays?: number | undefined;
  bottleneckFlagDays?: number | undefined;
  teams?: TeamInviteInput[] | undefined;
  phases?: ProgramPhaseInput[] | undefined;
  syllabusDocumentId?: string | null;
};

/** A person's place in a program team, mirroring the backend's `TeamPersonRole`. */
export enum TeamPersonRole {
  Founder = "FOUNDER",
  Member = "MEMBER",
}

/** One hit of Takımlar's person search: the person with their team. */
export type ProgramTeamPeopleHit = {
  id: string;
  fullName: string;
  role: TeamPersonRole;
  jobTitle: string | null;
  organizationId: string;
  teamName: string;
};

/** `GET /api/coordinator/programs/{id}/team-people?q=`; `truncated` when more people matched than were sent. */
export type ProgramTeamPeople = {
  people: ProgramTeamPeopleHit[];
  truncated: boolean;
};

export type ProgramTeamPerson = {
  id: string;
  name: string;
  jobTitle: string | null;
  email: string | null;
  joinedAt: string | null;
};

/** A request of the team that staff may still close; `meetingAt` is its planned meeting, cancelled with it. */
export type ClosableRequest = {
  id: string;
  mentorName: string;
  topic: string;
  status: MentorshipRequestStatus;
  createdAt: string;
  meetingAt: string | null;
};

/** The Takımlar drawer (`GET /api/coordinator/programs/{id}/team-details/{organizationId}`). */
export type ProgramTeamDetail = {
  organizationId: string;
  name: string;
  sector: string | null;
  lead: ProgramTeamPerson | null;
  code: string | null;
  members: ProgramTeamPerson[];
  mentorships: CoordinatorMentorship[];
  closableRequests: ClosableRequest[];
};
