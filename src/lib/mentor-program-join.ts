import {
  ProgramMentorInvitedBy,
  ProgramMentorStatus,
  ProgramStatus,
  type Program,
  type ProgramMentor,
} from "@/interfaces/program";

/** A program the mentor belongs to or asked to join, with its coordinator's decision so far. */
export type MentorProgramMembership = {
  programId: string;
  programName: string;
  status: ProgramMentorStatus;
};

/** An open program the mentor may still ask to join. */
export type JoinableProgram = { id: string; name: string };

function ownRow(program: Program, mentorId: string): ProgramMentor | undefined {
  return program.mentors.find((row) => row.mentorId === mentorId);
}

/**
 * The mentor's own requests and memberships, as the backend's application list has them. A coordinator's
 * invitation is not the mentor's request: an open one is answered on the invitation screen, and a declined one is
 * not a rejection of the mentor. A finished program stays on the list: the mentor was in it.
 */
export function mentorProgramMemberships(
  programs: readonly Program[],
  mentorId: string,
): MentorProgramMembership[] {
  return programs.flatMap((program) => {
    const row = ownRow(program, mentorId);
    if (
      !row ||
      (row.invitedBy !== ProgramMentorInvitedBy.Mentor &&
        row.status !== ProgramMentorStatus.Accepted)
    ) {
      return [];
    }
    return [
      { programId: program.id, programName: program.name, status: row.status },
    ];
  });
}

/**
 * Open programs the mentor has no row in at all. Any row, whatever its state, keeps a program off the list, so a
 * request sent from here can only add one and never reopen or replace a decision.
 */
export function joinablePrograms(
  programs: readonly Program[],
  mentorId: string,
): JoinableProgram[] {
  return programs
    .filter(
      (program) =>
        program.status === ProgramStatus.Active && !ownRow(program, mentorId),
    )
    .map((program) => ({ id: program.id, name: program.name }));
}

/** The picks that are still joinable: a refreshed list drops a program the mentor has meanwhile asked for. */
export function requestablePicks(
  picked: readonly string[],
  joinable: readonly JoinableProgram[],
): string[] {
  const open = new Set(joinable.map((program) => program.id));
  return picked.filter((id) => open.has(id));
}
