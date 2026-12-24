import { describe, expect, it } from "vitest";

import {
  MentorshipRequestMessageType,
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import {
  mentorshipThreads,
  searchThreads,
  sharedFileMessage,
  sharedFileName,
  topicTabs,
} from "@/lib/mentorship-messages";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";

const TEXTS = { locale: "tr", topicLabel: (value: string) => value };

function chat(
  id: string,
  overrides: Partial<MentorshipRequest> = {},
  message: { at: string; body?: string; from?: string } | null = null,
) {
  return menteeRequestFixture({
    id,
    status: MentorshipRequestStatus.Accepted,
    requesterName: "Gamze Kozak",
    organizationName: "Atlas AI",
    messages: message
      ? [
          {
            id: `${id}-m`,
            authorId: message.from ?? "mentee-1",
            authorName: "Yazan",
            messageType: MentorshipRequestMessageType.MenteeMessage,
            body: message.body ?? "Merhaba",
            createdAt: message.at,
          },
        ]
      : [],
    ...overrides,
  });
}

describe("shared file messages", () => {
  it("round-trips a file name through the message body", () => {
    expect(sharedFileName(sharedFileMessage("pitch-deck.pdf"))).toBe(
      "pitch-deck.pdf",
    );
  });

  it("returns null for an ordinary message", () => {
    expect(sharedFileName("Yarın görüşelim mi?")).toBeNull();
  });
});

describe("mentorshipThreads", () => {
  const strategy = chat(
    "strategy",
    { supportArea: "Strateji" },
    { at: "2026-09-20T09:00:00Z" },
  );
  const funding = chat(
    "funding",
    { supportArea: "Yatırım" },
    { at: "2026-09-24T09:00:00Z" },
  );
  const otherTeam = chat(
    "other",
    { organizationId: "org-2", organizationName: "Döngü" },
    { at: "2026-09-22T09:00:00Z" },
  );
  const shape = (requests: MentorshipRequest[], role: UserRole.Mentor) =>
    mentorshipThreads(requests, role).map((thread) => ({
      key: thread.key,
      newest: thread.newest.id,
      topics: thread.topics.map((topic) => topic.id),
      unread: thread.unreadCount,
    }));

  it("gives a mentor one thread per team, newest message first, with every topic's unread", () => {
    expect(shape([strategy, otherTeam, funding], UserRole.Mentor)).toEqual([
      {
        key: "org-1",
        newest: "funding",
        topics: ["funding", "strategy"],
        unread: 2,
      },
      { key: "org-2", newest: "other", topics: ["other"], unread: 1 },
    ]);
  });

  it("gives a mentee one thread per mentor, whichever team member asked", () => {
    const teammate = chat("teammate", { requesterId: "mentee-2" });
    const elsewhere = chat("elsewhere", { mentorId: "mentor-2" });

    expect(
      mentorshipThreads([strategy, teammate, elsewhere], UserRole.Mentee).map(
        (thread) => thread.topics.map((topic) => topic.id),
      ),
    ).toEqual([["strategy", "teammate"], ["elsewhere"]]);
  });

  it("orders a chat nobody wrote in by its request, and leaves closed requests out", () => {
    const quiet = chat("quiet", { createdAt: "2026-09-23T09:00:00Z" });
    const declined = chat("declined", {
      status: MentorshipRequestStatus.Declined,
    });
    const withdrawn = chat("withdrawn", {
      status: MentorshipRequestStatus.Withdrawn,
    });

    expect(
      shape([declined, strategy, quiet, funding, withdrawn], UserRole.Mentor),
    ).toEqual([
      expect.objectContaining({ topics: ["funding", "quiet", "strategy"] }),
    ]);
  });
});

describe("searchThreads", () => {
  const threads = mentorshipThreads(
    [
      chat(
        "funding",
        { supportArea: "Yatırım", mentorName: "Barış Öztürk" },
        { at: "2026-09-24T09:00:00Z", body: "Sunum hazır" },
      ),
      chat(
        "strategy",
        {
          supportArea: "Strateji",
          mentorName: "Barış Öztürk",
          summary: "Fiyatlama modeli",
        },
        {
          at: "2026-09-20T09:00:00Z",
          body: "Rakip analizi\nproposedSlots:2026-09-10T17:00",
        },
      ),
    ],
    UserRole.Mentor,
  );
  const found = (
    query: string,
    role: UserRole.Mentor | UserRole.Mentee = UserRole.Mentor,
  ) => searchThreads(threads, query, role, TEXTS).map(({ topic }) => topic.id);

  it("shows every thread on its newest topic without a search", () => {
    expect(found("  ")).toEqual(["funding"]);
  });

  it.each([
    ["the person", "gamze", "funding"],
    ["the team", "ATLAS", "funding"],
    ["an older topic", "strateji", "strategy"],
    ["an older topic's summary", "fiyatlama", "strategy"],
    ["a message in an older topic", "rakip", "strategy"],
  ])("finds the thread by %s, on the topic that matched", (_, query, id) => {
    expect(found(query)).toEqual([id]);
  });

  it("finds a topic by its name in the page's language", () => {
    const english = {
      locale: "en",
      topicLabel: (value: string) =>
        value === "Yatırım" ? "Investment" : value,
    };

    expect(
      searchThreads(threads, "invest", UserRole.Mentor, english),
    ).toHaveLength(1);
  });

  it("does not match the viewer's own name or the machine-readable slot line", () => {
    expect(found("barış")).toEqual([]);
    expect(found("barış", UserRole.Mentee)).toEqual(["funding"]);
    expect(found("gamze", UserRole.Mentee)).toEqual([]);
    expect(found("proposedSlots")).toEqual([]);
  });
});

describe("topicTabs", () => {
  it("marks the open topic and dates the topics that repeat", () => {
    const tabs = topicTabs(
      [
        chat(
          "a",
          { supportArea: "Strateji", createdAt: "2026-09-12T09:00:00Z" },
          { at: "2026-09-24T09:00:00Z" },
        ),
        chat("b", { supportArea: "Yatırım" }),
        chat("c", {
          supportArea: "Strateji",
          createdAt: "2026-09-03T09:00:00Z",
        }),
      ],
      "b",
      UserRole.Mentor,
      TEXTS,
    );

    expect(tabs).toEqual([
      { id: "a", label: "Strateji · 12 Eyl", unreadCount: 1, isCurrent: false },
      { id: "b", label: "Yatırım", unreadCount: 0, isCurrent: true },
      { id: "c", label: "Strateji · 3 Eyl", unreadCount: 0, isCurrent: false },
    ]);
  });
});
