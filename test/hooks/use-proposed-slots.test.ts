import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useProposedSlots } from "@/hooks/use-proposed-slots";
import {
  MAX_PROPOSED_SLOT_COUNT,
  PreferredSlotsIssue,
} from "@/lib/mentor-availability-days";
import { freezeDate } from "@test/test-utils";

describe("useProposedSlots", () => {
  beforeEach(() => {
    freezeDate("2026-11-18T09:00:00");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts with one empty row and nothing to send", () => {
    const { result } = renderHook(() => useProposedSlots());

    expect(result.current.rows).toEqual([
      { slot: { date: "", time: "" }, tooSoon: false },
    ]);
    expect(result.current.issue).toBe(PreferredSlotsIssue.Missing);
    expect(result.current.canPropose).toBe(false);
  });

  it("marks the row that starts within four hours and blocks sending until it is fixed", () => {
    const { result } = renderHook(() => useProposedSlots());

    act(() => result.current.update(0, { date: "2026-11-20", time: "14:00" }));
    act(() => result.current.add());
    act(() => result.current.update(1, { date: "2026-11-18", time: "11:00" }));

    expect(result.current.rows.map((row) => row.tooSoon)).toEqual([
      false,
      true,
    ]);
    expect(result.current.issue).toBe(PreferredSlotsIssue.TooSoon);
    expect(result.current.canPropose).toBe(false);

    act(() => result.current.update(1, { time: "13:00" }));

    expect(result.current.rows.map((row) => row.tooSoon)).toEqual([
      false,
      false,
    ]);
    expect(result.current.canPropose).toBe(true);
    expect(result.current.validSlots()).toEqual([
      { date: "2026-11-20", time: "14:00" },
      { date: "2026-11-18", time: "13:00" },
    ]);
  });

  it("sends again once the too-soon row is emptied", () => {
    const { result } = renderHook(() => useProposedSlots());

    act(() => result.current.update(0, { date: "2026-11-20", time: "14:00" }));
    act(() => result.current.add());
    act(() => result.current.update(1, { date: "2026-11-18", time: "10:00" }));
    expect(result.current.canPropose).toBe(false);

    act(() => result.current.update(1, { date: "", time: "" }));

    expect(result.current.issue).toBeNull();
    expect(result.current.validSlots()).toEqual([
      { date: "2026-11-20", time: "14:00" },
    ]);
  });

  it("takes a time off the half-hour grid", () => {
    const { result } = renderHook(() => useProposedSlots());

    act(() => result.current.update(0, { date: "2026-11-20", time: "14:15" }));

    expect(result.current.issue).toBeNull();
    expect(result.current.validSlots()).toEqual([
      { date: "2026-11-20", time: "14:15" },
    ]);
  });

  it("asks to finish a half-filled row instead of leaving it out", () => {
    const { result } = renderHook(() => useProposedSlots());

    act(() => result.current.update(0, { date: "2026-11-20", time: "14:00" }));
    act(() => result.current.add());
    act(() => result.current.update(1, { time: "15:00" }));

    expect(result.current.issue).toBe(PreferredSlotsIssue.Incomplete);
    expect(result.current.canPropose).toBe(false);
  });

  it("stops adding rows at the proposal limit", () => {
    const { result } = renderHook(() => useProposedSlots());

    for (let count = 1; count < MAX_PROPOSED_SLOT_COUNT + 2; count += 1) {
      act(() => result.current.add());
    }

    expect(result.current.rows).toHaveLength(MAX_PROPOSED_SLOT_COUNT);
    expect(result.current.canAdd).toBe(false);
  });
});
