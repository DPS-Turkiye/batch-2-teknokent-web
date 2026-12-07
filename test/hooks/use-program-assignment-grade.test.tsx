import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/common/toaster";
import { useProgramAssignmentGrade } from "@/hooks/use-program-assignment-grade";
import { gradeProgramAssignment } from "@/lib/client/program-assignments";
import {
  GradeDraftProblem,
  MAX_GRADE_NOTE,
} from "@/lib/program-assignment-grade";
import {
  gradedTeam,
  programAssignment,
  programAssignmentTeam,
} from "@test/fixtures/program-assignments";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/program-assignments", () => ({
  gradeProgramAssignment: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}

function renderGrade() {
  return renderHook(() => useProgramAssignmentGrade("program-1"), { wrapper });
}

describe("useProgramAssignmentGrade", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(gradeProgramAssignment).mockResolvedValue(programAssignment());
  });

  it("opens empty on a team not graded yet and holds the save until a score or a note is given", () => {
    const { result } = renderGrade();
    expect(result.current.draft).toBeNull();
    expect(result.current.canSave).toBe(false);

    act(() =>
      result.current.start(programAssignment(), programAssignmentTeam()),
    );
    expect(result.current.teamName).toBe("Döngü");
    expect(result.current.assignmentTitle).toBe("Pazar araştırması");
    expect(result.current.regrade).toBe(false);
    expect(result.current.draft).toEqual({ score: "", note: "" });
    expect(result.current.problem).toBeNull();
    expect(result.current.canSave).toBe(false);
    act(() => result.current.save());
    expect(gradeProgramAssignment).not.toHaveBeenCalled();
  });

  it("saves the score and the trimmed note for that team, then closes and says the team was told", async () => {
    const { result } = renderGrade();
    act(() =>
      result.current.start(programAssignment(), programAssignmentTeam()),
    );
    act(() => result.current.setScore("85"));
    act(() => result.current.setNote("  Rakipler eksik. "));
    expect(result.current.canSave).toBe(true);
    act(() => result.current.save());

    await waitFor(() => expect(result.current.draft).toBeNull());
    expect(gradeProgramAssignment).toHaveBeenCalledWith(
      "program-1",
      "odev-1",
      "org-1",
      { score: 85, note: "Rakipler eksik." },
    );
    expect(
      await screen.findByText("Değerlendirme kaydedildi; takıma bildirildi."),
    ).toBeInTheDocument();
  });

  it("starts a graded team from its grade and saves only once something changes", () => {
    const { result } = renderGrade();
    act(() => result.current.start(programAssignment(), gradedTeam()));
    expect(result.current.regrade).toBe(true);
    expect(result.current.draft).toEqual({
      score: "85",
      note: "Hedef pazar net, rakipler eksik.",
    });
    expect(result.current.canSave).toBe(false);

    act(() => result.current.setScore(""));
    expect(result.current.canSave).toBe(true);
    act(() => result.current.setNote(""));
    expect(result.current.canSave).toBe(false);
  });

  it("reports a score out of range and keeps the note within its limit", () => {
    const { result } = renderGrade();
    act(() =>
      result.current.start(programAssignment(), programAssignmentTeam()),
    );
    act(() => result.current.setScore("120"));
    expect(result.current.problem).toBe(GradeDraftProblem.ScoreRange);
    expect(result.current.canSave).toBe(false);

    act(() => result.current.setNote("x".repeat(MAX_GRADE_NOTE + 5)));
    expect(result.current.noteLength).toBe(MAX_GRADE_NOTE);
  });

  it("takes whole scores only: a decimal is reported and never sent", () => {
    const { result } = renderGrade();
    act(() =>
      result.current.start(programAssignment(), programAssignmentTeam()),
    );
    act(() => result.current.setScore("87.9"));
    expect(result.current.problem).toBe(GradeDraftProblem.ScoreRange);
    expect(result.current.canSave).toBe(false);
    act(() => result.current.save());
    expect(gradeProgramAssignment).not.toHaveBeenCalled();

    act(() => result.current.setScore("87"));
    expect(result.current.problem).toBeNull();
    expect(result.current.canSave).toBe(true);
  });

  it("keeps the dialog open and shows the backend's reason when the save fails", async () => {
    vi.mocked(gradeProgramAssignment).mockRejectedValue(
      new Error("Bir puan ya da bir not girin."),
    );
    const { result } = renderGrade();
    act(() =>
      result.current.start(programAssignment(), programAssignmentTeam()),
    );
    act(() => result.current.setNote("Not."));
    act(() => result.current.save());

    expect(
      await screen.findByText("Bir puan ya da bir not girin."),
    ).toBeInTheDocument();
    expect(result.current.draft).toEqual({ score: "", note: "Not." });
  });

  it("closes on cancel without saving", () => {
    const { result } = renderGrade();
    act(() => result.current.start(programAssignment(), gradedTeam()));
    act(() => result.current.cancel());
    expect(result.current.draft).toBeNull();
    expect(gradeProgramAssignment).not.toHaveBeenCalled();
  });
});
