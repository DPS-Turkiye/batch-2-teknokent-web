import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MenteeWeekGrid } from "@/components/calendar/mentee-week-grid";
import { weekDays } from "@/lib/calendar";
import { lessonSession } from "@test/fixtures/program-calendar";
import { renderWithQueryClient } from "@test/test-utils";

const MONDAY = new Date(2026, 7, 24);
const DAYS = weekDays(MONDAY, 7);
const HOURS = [9, 10, 11] as const;

function renderGrid(
  allDayByDay: Parameters<typeof MenteeWeekGrid>[0]["allDayByDay"],
) {
  return renderWithQueryClient(
    <MenteeWeekGrid
      days={DAYS}
      hours={HOURS}
      entriesByDay={DAYS.map(() => [])}
      allDayByDay={allDayByDay}
      today={MONDAY}
      onSelectMeeting={vi.fn()}
      onSelectProgramEvent={vi.fn()}
    />,
  );
}

describe("MenteeWeekGrid", () => {
  it("draws Monday to Sunday, the weekend included", () => {
    renderGrid(DAYS.map(() => []));

    for (const day of ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"]) {
      expect(screen.getByText(day)).toBeInTheDocument();
    }
    expect(screen.getByText("29")).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
  });

  // jsdom does no layout, so the regression (Trello #77: a 760 px floor in a ~700 px box hid Sunday) is checked
  // on the classes: nothing in the grid may demand a fixed minimum width.
  it("sets no fixed minimum width that could push Sunday out of its box", () => {
    const { container } = renderGrid(
      DAYS.map((_, index) => (index === 6 ? [lessonSession()] : [])),
    );

    expect(screen.getByText("Paz")).toBeInTheDocument();
    expect(container.querySelector('[class*="min-w-["]')).toBeNull();
  });
});
