import { describe, expect, it } from "vitest";

import {
  ProgramMentorInvitedBy,
  ProgramMentorStatus,
  ProgramStatus,
} from "@/interfaces/program";
import {
  joinablePrograms,
  mentorProgramMemberships,
  requestablePicks,
} from "@/lib/mentor-program-join";
import { program, programMentor } from "@test/fixtures/program";

const MENTOR_ID = "mentor-1";

function own(status: ProgramMentorStatus, invitedBy: ProgramMentorInvitedBy) {
  return programMentor({ mentorId: MENTOR_ID, status, invitedBy });
}

const accepted = program({
  id: "accepted",
  name: "Seed",
  mentors: [
    own(ProgramMentorStatus.Accepted, ProgramMentorInvitedBy.Coordinator),
  ],
});
const waiting = program({
  id: "waiting",
  name: "METUStars",
  mentors: [own(ProgramMentorStatus.Pending, ProgramMentorInvitedBy.Mentor)],
});
const refused = program({
  id: "refused",
  name: "Growth",
  mentors: [own(ProgramMentorStatus.Rejected, ProgramMentorInvitedBy.Mentor)],
});
const openInvitation = program({
  id: "invited",
  name: "Invited",
  mentors: [
    own(ProgramMentorStatus.Pending, ProgramMentorInvitedBy.Coordinator),
  ],
});
const declinedInvitation = program({
  id: "declined",
  name: "Declined",
  mentors: [
    own(ProgramMentorStatus.Rejected, ProgramMentorInvitedBy.Coordinator),
  ],
});
const open = program({
  id: "open",
  name: "Kuluçka",
  mentors: [programMentor({ mentorId: "someone-else" })],
});
const finished = program({
  id: "finished",
  name: "2025",
  status: ProgramStatus.Completed,
});
const draft = program({
  id: "draft",
  name: "Next",
  status: ProgramStatus.Draft,
});

const ALL = [
  accepted,
  waiting,
  refused,
  openInvitation,
  declinedInvitation,
  open,
  finished,
  draft,
];

describe("mentorProgramMemberships", () => {
  it("lists the mentor's memberships and own requests with each decision, but not a coordinator's invitation", () => {
    expect(mentorProgramMemberships(ALL, MENTOR_ID)).toEqual([
      {
        programId: "accepted",
        programName: "Seed",
        status: ProgramMentorStatus.Accepted,
      },
      {
        programId: "waiting",
        programName: "METUStars",
        status: ProgramMentorStatus.Pending,
      },
      {
        programId: "refused",
        programName: "Growth",
        status: ProgramMentorStatus.Rejected,
      },
    ]);
  });

  it("does not take another mentor's row for the mentor's own", () => {
    expect(mentorProgramMemberships([open], MENTOR_ID)).toEqual([]);
  });
});

describe("joinablePrograms", () => {
  it("offers only open programs the mentor has no row in, whatever that row's state", () => {
    expect(joinablePrograms(ALL, MENTOR_ID)).toEqual([
      { id: "open", name: "Kuluçka" },
    ]);
  });

  it("offers nothing while no program is open", () => {
    expect(joinablePrograms([finished, draft], MENTOR_ID)).toEqual([]);
  });
});

describe("requestablePicks", () => {
  it("keeps the picks that are still joinable, in the order they were picked", () => {
    expect(
      requestablePicks(
        ["b", "gone", "a"],
        [
          { id: "a", name: "A" },
          { id: "b", name: "B" },
        ],
      ),
    ).toEqual(["b", "a"]);
  });
});
