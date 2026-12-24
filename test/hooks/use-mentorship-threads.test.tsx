import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useMentorshipThreads } from "@/hooks/use-mentorship-threads";
import {
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";

function request(
  id: string,
  organizationId: string,
  day: string,
  status = MentorshipRequestStatus.Accepted,
) {
  return menteeRequestFixture({
    id,
    organizationId,
    status,
    supportArea: id,
    createdAt: `2026-09-${day}T10:00:00Z`,
  });
}

const older = request("older", "org-a", "10");
const newer = request("newer", "org-a", "20");
const other = request("other", "org-b", "15");

type Props = {
  requests: MentorshipRequest[] | undefined;
  linked: string | null;
};

function renderThreads(initialProps: Props) {
  return renderHook(
    ({ requests, linked }: Props) =>
      useMentorshipThreads(requests, UserRole.Mentor, linked),
    { initialProps },
  );
}

describe("useMentorshipThreads", () => {
  it("opens the newest topic of the newest thread", () => {
    const { result } = renderThreads({
      requests: [older, other, newer],
      linked: null,
    });

    expect(result.current.threads).toHaveLength(2);
    expect(result.current.active?.id).toBe("newer");
    expect(result.current.activeThread?.key).toBe("org-a");
    expect(result.current.topics.map((topic) => topic.id)).toEqual([
      "newer",
      "older",
    ]);
  });

  it("opens a linked request's row on that topic", () => {
    const { result } = renderThreads({
      requests: [older, other, newer],
      linked: "older",
    });

    expect(result.current.active?.id).toBe("older");
    expect(result.current.activeThread?.key).toBe("org-a");
    expect(result.current.topics.find((topic) => topic.isCurrent)?.id).toBe(
      "older",
    );
  });

  it("opens the linked request once it arrives, even after another chat was shown", () => {
    const { result, rerender } = renderThreads({
      requests: [other],
      linked: "older",
    });
    expect(result.current.active?.id).toBe("other");

    rerender({ requests: [other, older], linked: "older" });
    expect(result.current.active?.id).toBe("older");
  });

  it("keeps the open chat when a new message moves another one to the top", () => {
    const { result, rerender } = renderThreads({
      requests: [newer, other],
      linked: null,
    });
    expect(result.current.active?.id).toBe("newer");

    rerender({
      requests: [newer, request("other", "org-b", "25")],
      linked: null,
    });
    expect(result.current.threads[0]?.key).toBe("org-b");
    expect(result.current.active?.id).toBe("newer");
  });

  it("falls back to the newest chat when the open one closes", () => {
    const { result, rerender } = renderThreads({
      requests: [newer, older, other],
      linked: null,
    });
    act(() => result.current.select("older"));
    expect(result.current.active?.id).toBe("older");

    rerender({
      requests: [
        newer,
        other,
        request("older", "org-a", "10", MentorshipRequestStatus.Declined),
      ],
      linked: null,
    });
    expect(result.current.active?.id).toBe("newer");
  });

  it("has nothing open before the requests load", () => {
    const { result } = renderThreads({ requests: undefined, linked: null });

    expect(result.current.active).toBeNull();
    expect(result.current.activeThread).toBeNull();
    expect(result.current.topics).toEqual([]);
  });
});
