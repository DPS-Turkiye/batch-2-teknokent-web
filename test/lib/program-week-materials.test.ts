import { describe, expect, it } from "vitest";

import { DOCUMENT_MAX_BYTES } from "@/lib/const";
import {
  materialsOfWeek,
  WEEK_MATERIALS_PER_WEEK,
  WeekMaterialProblem,
  weekMaterialProblem,
} from "@/lib/program-week-materials";
import { weekMaterial } from "@test/fixtures/program-week-material";

function file(name: string, size = 10) {
  const made = new File(["x"], name);
  Object.defineProperty(made, "size", { value: size });
  return made;
}

describe("weekMaterialProblem", () => {
  it.each(["sunum.pdf", "Okuma.DOCX", "tablo.xlsx", "Ders 3.pptx"])(
    "accepts %s",
    (name) => {
      expect(weekMaterialProblem(file(name), 0)).toBeNull();
    },
  );

  it.each(["eski.ppt", "video.mp4", "foto.png", "arsiv.zip", "pdf"])(
    "refuses %s as a type the backend does not take",
    (name) => {
      expect(weekMaterialProblem(file(name), 0)).toBe(
        WeekMaterialProblem.NotAllowed,
      );
    },
  );

  it("accepts a file exactly at 25 MB and refuses one byte more", () => {
    expect(
      weekMaterialProblem(file("a.pdf", DOCUMENT_MAX_BYTES), 0),
    ).toBeNull();
    expect(weekMaterialProblem(file("a.pdf", DOCUMENT_MAX_BYTES + 1), 0)).toBe(
      WeekMaterialProblem.TooLarge,
    );
  });

  it("refuses any file once the week holds twenty", () => {
    expect(
      weekMaterialProblem(file("a.pdf"), WEEK_MATERIALS_PER_WEEK - 1),
    ).toBeNull();
    expect(weekMaterialProblem(file("a.pdf"), WEEK_MATERIALS_PER_WEEK)).toBe(
      WeekMaterialProblem.WeekFull,
    );
  });
});

describe("materialsOfWeek", () => {
  it("keeps one week's files in the order they came", () => {
    const first = weekMaterial({ id: "a", week: 2 });
    const other = weekMaterial({ id: "b", week: 3 });
    const second = weekMaterial({ id: "c", week: 2 });

    expect(materialsOfWeek([first, other, second], 2)).toEqual([first, second]);
    expect(materialsOfWeek([first], 5)).toEqual([]);
  });
});
