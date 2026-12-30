import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useMentorshipThreads } from "@/hooks/use-mentorship-threads";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";

function request(id: string, requesterId: string, day: string) {
  return menteeRequestFixture({
    id,
    requesterId,
    createdAt: `2026-09-${day}T10:00:00Z`,
  });
}

const older = request("older", "ada", "10");
const newer = request("newer", "ada", "20");
const other = request("other", "can", "15");

type Props = {
  requests: MentorshipRequest[] | undefined;
  linked: string | null;
};

function renderThreads(initialProps: Props) {
  return renderHook(
    ({ requests, linked }: Props) =>
      useMentorshipThreads(requests, UserRole.Mentor, "mentor-1", linked),
    { initialProps },
  );
}

describe("useMentorshipThreads", () => {
  it("opens the chat that moved last", () => {
    const { result } = renderThreads({
      requests: [older, other, newer],
      linked: null,
    });

    expect(result.current.threads.map((thread) => thread.key)).toEqual([
      "ada",
      "can",
    ]);
    expect(result.current.active?.key).toBe("ada");
  });

  it("opens the chat of a linked request", () => {
    const { result } = renderThreads({
      requests: [older, other, newer],
      linked: "other",
    });

    expect(result.current.active?.key).toBe("can");
  });

  it("opens the linked chat once it arrives, even after another was shown", () => {
    const { result, rerender } = renderThreads({
      requests: [other],
      linked: "older",
    });
    expect(result.current.active?.key).toBe("can");

    rerender({ requests: [other, older], linked: "older" });
    expect(result.current.active?.key).toBe("ada");
  });

  it("keeps the open chat when a new message moves another one to the top", () => {
    const { result, rerender } = renderThreads({
      requests: [newer, other],
      linked: null,
    });

    rerender({
      requests: [newer, request("other", "can", "25")],
      linked: null,
    });
    expect(result.current.threads[0]?.key).toBe("can");
    expect(result.current.active?.key).toBe("ada");
  });

  it("keeps the viewer's own pick over the link until the link changes", () => {
    const { result, rerender } = renderThreads({
      requests: [newer, other],
      linked: "newer",
    });
    act(() => result.current.select("can"));
    expect(result.current.active?.key).toBe("can");

    rerender({ requests: [newer, other], linked: "older" });
    rerender({ requests: [newer, other], linked: "newer" });
    expect(result.current.active?.key).toBe("ada");
  });

  it("has nothing open before the requests load", () => {
    const { result } = renderThreads({ requests: undefined, linked: null });

    expect(result.current.active).toBeNull();
    expect(result.current.threads).toEqual([]);
  });
});
