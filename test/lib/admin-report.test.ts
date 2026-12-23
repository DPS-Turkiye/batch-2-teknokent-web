import { describe, expect, it } from "vitest";

import { AdminReportFile } from "@/interfaces/admin-report";
import {
  adminReportFilename,
  adminReportPayload,
  adminReportProblem,
  defaultReportStart,
  emptyAdminReportForm,
  toggleReportProgram,
} from "@/lib/admin-report";

const programs = [
  {
    id: "atlas",
    name: "Atlas",
    createdAt: "2026-08-20T09:00:00Z",
    startDate: "2026-10-01",
  },
  {
    id: "kuzey",
    name: "Kuzey",
    createdAt: "2026-08-25T09:00:00Z",
    startDate: "2026-09-15",
  },
  {
    id: "undated",
    name: "Tarihsiz",
    createdAt: "2026-09-01T09:00:00Z",
    startDate: null,
  },
];

describe("official report form", () => {
  it("starts with no program, today as the end and both switches on", () => {
    expect(emptyAdminReportForm("2026-12-22")).toEqual({
      programIds: [],
      from: null,
      to: "2026-12-22",
      note: "",
      includeScores: true,
      includeComments: true,
    });
  });

  it("starts from the earliest chosen program, or the day one was added without a start date", () => {
    const start = (...ids: string[]) =>
      defaultReportStart(programs, ids, "2026-12-22");

    expect(start()).toBe("");
    expect(start("atlas")).toBe("2026-10-01");
    expect(start("atlas", "kuzey")).toBe("2026-09-15");
    expect(start("atlas", "undated")).toBe("2026-09-01");
  });

  it("starts today for a program that has not started yet", () => {
    expect(defaultReportStart(programs, ["atlas"], "2026-09-20")).toBe(
      "2026-09-20",
    );
  });

  it("adds a program and takes it out again", () => {
    expect(toggleReportProgram(["atlas"], "kuzey")).toEqual(["atlas", "kuzey"]);
    expect(toggleReportProgram(["atlas", "kuzey"], "atlas")).toEqual(["kuzey"]);
  });

  it("says what is missing, one thing at a time", () => {
    const form = emptyAdminReportForm("2026-12-22");
    const chosen = { ...form, programIds: ["atlas"] };

    expect(adminReportProblem(form, "")).toBe("programs");
    expect(
      adminReportProblem(
        { ...form, programIds: Array.from({ length: 21 }, (_, i) => `p${i}`) },
        "2026-10-01",
      ),
    ).toBe("tooMany");
    expect(adminReportProblem(chosen, "")).toBe("dates");
    expect(adminReportProblem({ ...chosen, to: "" }, "2026-10-01")).toBe(
      "dates",
    );
    expect(adminReportProblem(chosen, "0202-10-01")).toBe("dates");
    expect(adminReportProblem(chosen, "2026-12-23")).toBe("order");
    expect(adminReportProblem(chosen, "2026-12-22")).toBeNull();
  });

  it("sends a blank note as none", () => {
    const form = { ...emptyAdminReportForm("2026-12-22"), programIds: ["a"] };

    expect(adminReportPayload({ ...form, note: "  " }, "2026-10-01")).toEqual({
      programIds: ["a"],
      from: "2026-10-01",
      to: "2026-12-22",
      note: null,
      includeScores: true,
      includeComments: true,
    });
    expect(
      adminReportPayload({ ...form, note: " Not " }, "2026-10-01").note,
    ).toBe("Not");
  });

  it("names a file after its days, as the backend does", () => {
    expect(
      adminReportFilename(
        { from: "2026-10-01", to: "2026-12-22" },
        AdminReportFile.Xlsx,
      ),
    ).toBe("menton-rapor-2026-10-01-2026-12-22.xlsx");
  });
});
