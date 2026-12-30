import { describe, expect, it } from "vitest";

import { ProgramStatus } from "@/interfaces/program";
import {
  currentOrganizationProgram,
  processPrograms,
} from "@/lib/organization-programs";
import { organizationProgram } from "@test/fixtures/organization-programs";

const alpha = organizationProgram("p-1", "Alpha");
const beta = organizationProgram("p-2", "Beta");

describe("currentOrganizationProgram", () => {
  it("uses the program the startup chose", () => {
    expect(
      currentOrganizationProgram({
        programs: [alpha, beta],
        activeProgramId: "p-1",
      }),
    ).toBe(alpha);
  });

  it("falls back to the last program joined, like the backend", () => {
    expect(
      currentOrganizationProgram({
        programs: [alpha, beta],
        activeProgramId: null,
      }),
    ).toBe(beta);
  });

  it("has no program without data or assignments", () => {
    expect(currentOrganizationProgram(undefined)).toBeNull();
    expect(
      currentOrganizationProgram({ programs: [], activeProgramId: null }),
    ).toBeNull();
  });
});

describe("processPrograms", () => {
  const own = [{ id: null, name: null }];

  it("lists the chosen program first, then the others, each with its name", () => {
    expect(
      processPrograms({ programs: [alpha, beta], activeProgramId: "p-2" }),
    ).toEqual([
      { id: "p-2", name: "Beta" },
      { id: "p-1", name: "Alpha" },
    ]);
  });

  it("leaves a startup in one program as it was, without a name", () => {
    expect(
      processPrograms({ programs: [alpha], activeProgramId: "p-1" }),
    ).toEqual(own);
    expect(processPrograms(undefined)).toEqual(own);
  });

  it("leaves out another program that is over", () => {
    const over = organizationProgram("p-3", "Eski", {
      status: ProgramStatus.Completed,
    });
    expect(
      processPrograms({ programs: [over, alpha], activeProgramId: "p-1" }),
    ).toEqual(own);
  });

  it("keeps the chosen program that is over beside the one that is running", () => {
    const over = organizationProgram("p-3", "Eski", {
      status: ProgramStatus.Completed,
    });
    expect(
      processPrograms({ programs: [over, alpha], activeProgramId: "p-3" }),
    ).toEqual([
      { id: "p-3", name: "Eski" },
      { id: "p-1", name: "Alpha" },
    ]);
  });
});
