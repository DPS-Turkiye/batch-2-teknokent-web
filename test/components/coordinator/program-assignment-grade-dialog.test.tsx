import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramAssignmentGradeDialog } from "@/components/coordinator/program-assignment-grade-dialog";
import type { ProgramAssignmentGrade } from "@/hooks/use-program-assignment-grade";
import { GradeDraftProblem } from "@/lib/program-assignment-grade";
import { renderWithQueryClient } from "@test/test-utils";

const start = vi.fn();
const cancel = vi.fn();
const setScore = vi.fn();
const setNote = vi.fn();
const save = vi.fn();

function grade(
  overrides: Partial<ProgramAssignmentGrade> = {},
): ProgramAssignmentGrade {
  return {
    assignmentTitle: "Pazar araştırması",
    teamName: "Döngü",
    regrade: false,
    draft: { score: "", note: "" },
    start,
    cancel,
    setScore,
    setNote,
    noteLength: 0,
    problem: null,
    canSave: false,
    save,
    saving: false,
    ...overrides,
  };
}

describe("ProgramAssignmentGradeDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders nothing while no team is being graded", () => {
    renderWithQueryClient(
      <ProgramAssignmentGradeDialog
        grade={grade({ draft: null, teamName: null, assignmentTitle: null })}
      />,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("names the team and the Ödev, takes a score and a note, and saves", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <ProgramAssignmentGradeDialog
        grade={grade({
          draft: { score: "8", note: "İyi" },
          noteLength: 3,
          canSave: true,
        })}
      />,
    );

    const dialog = within(
      screen.getByRole("dialog", { name: "Ödevi değerlendir" }),
    );
    expect(dialog.getByText("Döngü · Pazar araştırması")).toBeInTheDocument();
    expect(
      dialog.getByText(/Takım kaydettiğiniz anda görür ve bildirim alır/),
    ).toBeInTheDocument();
    const score = dialog.getByLabelText("Puan (0–100)");
    expect(score).toHaveAttribute("inputmode", "numeric");
    expect(score).toHaveAccessibleDescription(
      /Puan, not ya da ikisini birden girin/,
    );
    await user.type(score, "5");
    expect(setScore).toHaveBeenCalledWith("85");
    await user.type(score, "-");
    expect(setScore).toHaveBeenLastCalledWith("8-");
    await user.type(dialog.getByLabelText("Not"), ".");
    expect(setNote).toHaveBeenCalledWith("İyi.");
    expect(dialog.getByText("3/2000")).toBeInTheDocument();

    await user.click(dialog.getByRole("button", { name: "Kaydet" }));
    expect(save).toHaveBeenCalled();
    await user.click(dialog.getByRole("button", { name: "Vazgeç" }));
    expect(cancel).toHaveBeenCalled();
  });

  it("calls itself an edit on a graded team and says when the score is out of range", () => {
    renderWithQueryClient(
      <ProgramAssignmentGradeDialog
        grade={grade({
          regrade: true,
          draft: { score: "120", note: "" },
          problem: GradeDraftProblem.ScoreRange,
        })}
      />,
    );

    const dialog = within(
      screen.getByRole("dialog", { name: "Değerlendirmeyi düzenle" }),
    );
    expect(dialog.getByRole("alert")).toHaveTextContent(
      "Puan 0 ile 100 arasında bir tam sayı olmalı.",
    );
    expect(dialog.getByLabelText("Puan (0–100)")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(dialog.getByRole("button", { name: "Kaydet" })).toBeDisabled();
  });

  it("shows the saving state while the grade is sent", () => {
    renderWithQueryClient(
      <ProgramAssignmentGradeDialog grade={grade({ saving: true })} />,
    );
    expect(
      screen.getByRole("button", { name: "Kaydediliyor…" }),
    ).toBeDisabled();
  });
});
