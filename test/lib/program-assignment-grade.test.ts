import { describe, expect, it } from "vitest";

import {
  gradeDraftOf,
  gradeDraftProblem,
  GradeDraftProblem,
  gradeDraftUnchanged,
  gradeInput,
  isGraded,
} from "@/lib/program-assignment-grade";
import {
  gradedTeam,
  programAssignmentTeam,
} from "@test/fixtures/program-assignments";

describe("gradeDraftOf", () => {
  it("starts an ungraded copy empty and a graded one from its grade", () => {
    expect(gradeDraftOf(programAssignmentTeam())).toEqual({
      score: "",
      note: "",
    });
    expect(gradeDraftOf(gradedTeam())).toEqual({
      score: "85",
      note: "Hedef pazar net, rakipler eksik.",
    });
    expect(
      gradeDraftOf(gradedTeam({ gradeScore: 0, gradeNote: null })),
    ).toEqual({ score: "0", note: "" });
  });
});

describe("gradeDraftProblem", () => {
  it("accepts a score alone, a note alone, or both", () => {
    expect(gradeDraftProblem({ score: "70", note: "" })).toBeNull();
    expect(gradeDraftProblem({ score: "", note: "İyi iş." })).toBeNull();
    expect(gradeDraftProblem({ score: " 0 ", note: "Eksik." })).toBeNull();
    expect(gradeDraftProblem({ score: "100", note: "" })).toBeNull();
  });

  it("asks for a score or a note when both are empty or blank", () => {
    expect(gradeDraftProblem({ score: "", note: "" })).toBe(
      GradeDraftProblem.Empty,
    );
    expect(gradeDraftProblem({ score: "  ", note: "   " })).toBe(
      GradeDraftProblem.Empty,
    );
  });

  it.each([
    "101",
    "-1",
    "-",
    "7.5",
    "87.9",
    "87,9",
    "87.0",
    "1e2",
    "abc",
    "9".repeat(400),
  ])(
    "refuses the score %s, which is not a whole number from 0 to 100",
    (score) => {
      expect(gradeDraftProblem({ score, note: "Not." })).toBe(
        GradeDraftProblem.ScoreRange,
      );
    },
  );
});

describe("gradeInput", () => {
  it("sends the score as a number and the trimmed note, null for what is left out", () => {
    expect(gradeInput({ score: " 85 ", note: "  İyi iş. " })).toEqual({
      score: 85,
      note: "İyi iş.",
    });
    expect(gradeInput({ score: "", note: "Yalnızca not." })).toEqual({
      score: null,
      note: "Yalnızca not.",
    });
    expect(gradeInput({ score: "0", note: "  " })).toEqual({
      score: 0,
      note: null,
    });
  });
});

describe("gradeDraftUnchanged", () => {
  it("is true only when the save would leave the grade as it is", () => {
    const team = gradedTeam();
    expect(gradeDraftUnchanged(gradeDraftOf(team), team)).toBe(true);
    expect(
      gradeDraftUnchanged(
        { score: "85", note: " Hedef pazar net, rakipler eksik. " },
        team,
      ),
    ).toBe(true);
    expect(gradeDraftUnchanged({ score: "86", note: "" }, team)).toBe(false);
    expect(
      gradeDraftUnchanged(
        { score: "007", note: "" },
        gradedTeam({ gradeScore: 7, gradeNote: null }),
      ),
    ).toBe(true);
    expect(
      gradeDraftUnchanged({ score: "", note: "" }, programAssignmentTeam()),
    ).toBe(true);
  });
});

describe("isGraded", () => {
  it("tells a graded copy from one not graded yet", () => {
    expect(isGraded(gradedTeam())).toBe(true);
    expect(isGraded(programAssignmentTeam())).toBe(false);
  });
});
