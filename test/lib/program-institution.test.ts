import { describe, expect, it, vi } from "vitest";

import { InstitutionKind } from "@/interfaces/program-institution";
import {
  ALL_INSTITUTIONS,
  chosenInstitution,
  INSTITUTION_KINDS,
  INSTITUTION_NAME_MAX,
  InstitutionDeleteBlock,
  institutionDeleteBlock,
  institutionInput,
  institutionLogoUrl,
  institutionNameOf,
  programBrand,
  programsOfInstitution,
} from "@/lib/program-institution";
import {
  adminInstitution,
  odtuTeknokent,
} from "@test/fixtures/program-institution";

vi.mock("@/lib/const", () => ({
  getPublicBackendUrl: () => "https://api.example.test",
}));

describe("program institution rules", () => {
  it("offers every kind the backend knows", () => {
    expect(INSTITUTION_KINDS).toEqual([
      InstitutionKind.University,
      InstitutionKind.Technopark,
      InstitutionKind.Incubator,
      InstitutionKind.Company,
      InstitutionKind.PublicBody,
      InstitutionKind.Ngo,
      InstitutionKind.Other,
    ]);
  });

  it("points a logo at the backend's own address, and has none without a path", () => {
    expect(
      institutionLogoUrl("/api/public/institutions/inst-1/logo?v=doc-1"),
    ).toBe(
      "https://api.example.test/api/public/institutions/inst-1/logo?v=doc-1",
    );
    expect(institutionLogoUrl(null)).toBeNull();
  });

  it("sends a trimmed name and refuses an empty or too long one", () => {
    expect(
      institutionInput("  Bilkent Cyberpark ", InstitutionKind.Technopark),
    ).toEqual({
      name: "Bilkent Cyberpark",
      kind: InstitutionKind.Technopark,
    });
    expect(institutionInput("   ", InstitutionKind.Other)).toBeNull();
    expect(
      institutionInput(
        "a".repeat(INSTITUTION_NAME_MAX + 1),
        InstitutionKind.Other,
      ),
    ).toBeNull();
    expect(
      institutionInput("a".repeat(INSTITUTION_NAME_MAX), InstitutionKind.Other),
    ).not.toBeNull();
  });

  it("never offers Sil for ODTÜ Teknokent or an institution with programs", () => {
    expect(institutionDeleteBlock(odtuTeknokent)).toBe(
      InstitutionDeleteBlock.Default,
    );
    expect(institutionDeleteBlock(adminInstitution({ programCount: 2 }))).toBe(
      InstitutionDeleteBlock.HasPrograms,
    );
    expect(institutionDeleteBlock(adminInstitution())).toBeNull();
  });

  it("finds the draft's institution, or the default one when it names none", () => {
    const bilkent = adminInstitution({ id: "inst-2" });
    const list = [odtuTeknokent, bilkent];

    expect(chosenInstitution(list, null)).toBe(odtuTeknokent);
    expect(chosenInstitution(list, "inst-2")).toBe(bilkent);
    expect(chosenInstitution(list, "gone")).toBeNull();
    expect(chosenInstitution([], null)).toBeNull();
  });

  it("narrows programs to one institution, or keeps them all", () => {
    const programs = [
      { id: "p1", institutionId: "odtu" },
      { id: "p2", institutionId: "bilkent" },
    ];

    expect(programsOfInstitution(programs, ALL_INSTITUTIONS)).toEqual(programs);
    expect(programsOfInstitution(programs, "bilkent")).toEqual([
      { id: "p2", institutionId: "bilkent" },
    ]);
  });

  it("names an institution for an export, blank when unknown", () => {
    expect(institutionNameOf([odtuTeknokent], odtuTeknokent.id)).toBe(
      "ODTÜ Teknokent",
    );
    expect(institutionNameOf([], odtuTeknokent.id)).toBe("");
    expect(institutionNameOf([odtuTeknokent], undefined)).toBe("");
  });

  it("brands a program page only outside ODTÜ Teknokent", () => {
    expect(programBrand(null)).toBeNull();
    expect(programBrand(odtuTeknokent)).toBeNull();
    expect(
      programBrand(
        adminInstitution({ name: "Bilkent Cyberpark", logoPath: "/logo?v=1" }),
      ),
    ).toEqual({
      name: "Bilkent Cyberpark",
      logoUrl: "https://api.example.test/logo?v=1",
    });
    expect(programBrand(adminInstitution({ name: "Ar-Ge" }))).toEqual({
      name: "Ar-Ge",
      logoUrl: null,
    });
  });
});
