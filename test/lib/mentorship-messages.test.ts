import { describe, expect, it } from "vitest";

import { MeetingStatus } from "@/interfaces/meeting";
import {
  MentorshipRequestMessageType,
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import {
  canPlanMeeting,
  chatEntries,
  ChatEntryKind,
  ChatEvent,
  lastWrittenRequest,
  mentorshipThreads,
  messagingRequest,
  openQuestions,
  searchThreads,
  sharedFileMessage,
  sharedFileName,
  sharedFileOf,
  threadWithRequest,
  type MessagingRole,
} from "@/lib/mentorship-messages";
import { chatMessage, chatThread } from "@test/fixtures/chat-threads";
import {
  menteeMeetingFixture,
  menteeRequestFixture,
} from "@test/fixtures/mentee-home";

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
    expect(sharedFileOf({ body: "Yarın görüşelim mi?" })).toBeNull();
  });

  it("names a linked file as the backend does, not as the text claims", () => {
    expect(
      sharedFileOf({
        body: sharedFileMessage("plan.pdf"),
        documentId: "document-1",
        fileName: "gerçek-plan.pdf",
      }),
    ).toEqual({ name: "gerçek-plan.pdf", documentId: "document-1" });
  });

  it.each([
    ["the file was deleted", { documentId: null, fileName: null }],
    ["the backend does not link files yet", {}],
  ])("has nothing to open when %s", (_case, link) => {
    expect(
      sharedFileOf({ body: sharedFileMessage("plan.pdf"), ...link }),
    ).toEqual({ name: "plan.pdf", documentId: null });
  });
});

describe("mentorshipThreads", () => {
  const strategy = chat(
    "strategy",
    { createdAt: "2026-09-10T09:00:00Z" },
    { at: "2026-09-24T09:00:00Z" },
  );
  const funding = chat(
    "funding",
    { createdAt: "2026-09-20T09:00:00Z" },
    { at: "2026-09-21T09:00:00Z" },
  );
  const teammate = chat(
    "teammate",
    { requesterId: "mentee-2" },
    { at: "2026-09-22T09:00:00Z" },
  );
  const shape = (requests: MentorshipRequest[], role: MessagingRole) =>
    mentorshipThreads(requests, role, "mentee-1").map((thread) => ({
      key: thread.key,
      requests: thread.requests.map((request) => request.id),
      messages: thread.messages.map((message) => message.id),
      unread: thread.unreadCount,
    }));

  it("gives a mentor one chat per person, two for two people of one startup", () => {
    expect(shape([funding, teammate, strategy], UserRole.Mentor)).toEqual([
      {
        key: "mentee-1",
        requests: ["strategy", "funding"],
        messages: ["funding-m", "strategy-m"],
        unread: 2,
      },
      {
        key: "mentee-2",
        requests: ["teammate"],
        messages: ["teammate-m"],
        unread: 1,
      },
    ]);
  });

  it("gives a mentee one chat per mentor, without their teammates' chats", () => {
    const elsewhere = chat("elsewhere", { mentorId: "mentor-2" });

    expect(
      shape([strategy, teammate, elsewhere, funding], UserRole.Mentee).map(
        ({ key, requests }) => [key, requests],
      ),
    ).toEqual([
      ["mentor-1", ["strategy", "funding"]],
      ["mentor-2", ["elsewhere"]],
    ]);
  });

  it("keeps closed requests, and moves a chat up for a new request nobody wrote in yet", () => {
    const other = chat("other", { mentorId: "mentor-2" }, null);
    const declined = chat("declined", {
      status: MentorshipRequestStatus.Declined,
    });
    const asked = chat("asked", {
      mentorId: "mentor-2",
      createdAt: "2026-09-25T09:00:00Z",
    });

    expect(
      shape([declined, strategy, other, asked], UserRole.Mentee).map(
        ({ requests }) => requests,
      ),
    ).toEqual([
      ["other", "asked"],
      ["declined", "strategy"],
    ]);
  });

  it("finds the chat of any of its requests", () => {
    const threads = mentorshipThreads(
      [strategy, funding, teammate],
      UserRole.Mentor,
      "mentor-1",
    );

    expect(threadWithRequest(threads, "strategy")?.key).toBe("mentee-1");
    expect(threadWithRequest(threads, "teammate")?.key).toBe("mentee-2");
    expect(threadWithRequest(threads, "unknown")).toBeNull();
    expect(threadWithRequest(threads, null)).toBeNull();
  });
});

describe("messagingRequest", () => {
  const at = (day: string) => ({ createdAt: `2026-09-${day}T09:00:00Z` });

  it("saves a new message on the newest request that takes one", () => {
    const thread = chatThread(
      UserRole.Mentee,
      chat("old", { ...at("01"), status: MentorshipRequestStatus.Accepted }),
      chat("open", { ...at("10"), status: MentorshipRequestStatus.Pending }),
      chat("no", { ...at("20"), status: MentorshipRequestStatus.Declined }),
    );

    expect(messagingRequest(thread)?.id).toBe("open");
  });

  it("stays open once the two worked together, whatever the status is now", () => {
    const thread = chatThread(
      UserRole.Mentee,
      chat("worked", {
        status: MentorshipRequestStatus.Withdrawn,
        takesMessages: true,
      }),
    );

    expect(messagingRequest(thread)?.id).toBe("worked");
  });

  it("is read-only when every request was refused or withdrawn", () => {
    const thread = chatThread(
      UserRole.Mentee,
      chat("no", {
        ...at("01"),
        status: MentorshipRequestStatus.Declined,
        takesMessages: false,
      }),
      chat("back", { ...at("02"), status: MentorshipRequestStatus.Withdrawn }),
    );

    expect(messagingRequest(thread)).toBeNull();
  });
});

describe("chatEntries", () => {
  const question = (id: string, at: string) =>
    chatMessage(id, at, {
      messageType: MentorshipRequestMessageType.MentorQuestion,
    });

  it("merges the messages of every request by date, with the requests' story in between", () => {
    const thread = chatThread(
      UserRole.Mentee,
      chat("first", {
        supportArea: "Strateji",
        createdAt: "2026-09-01T09:00:00Z",
        acceptedAt: "2026-09-02T09:00:00Z",
        messages: [
          chatMessage("a", "2026-09-01T10:00:00Z"),
          chatMessage("d", "2026-09-06T10:00:00Z"),
        ],
      }),
      chat("second", {
        supportArea: "Yatırım",
        status: MentorshipRequestStatus.Declined,
        createdAt: "2026-09-04T09:00:00Z",
        updatedAt: "2026-09-07T09:00:00Z",
        messages: [chatMessage("c", "2026-09-05T10:00:00Z")],
      }),
    );

    expect(
      chatEntries(thread, UserRole.Mentee).map((entry) =>
        entry.kind === ChatEntryKind.Event
          ? `${entry.event} ${entry.topic}`
          : entry.message.id,
      ),
    ).toEqual([
      "requested Strateji",
      "a",
      "accepted Strateji",
      "requested Yatırım",
      "c",
      "d",
      "declined Yatırım",
    ]);
  });

  it("tells a request the calendar made as a planned meeting, not as an accepted request", () => {
    const thread = chatThread(
      UserRole.Mentor,
      chat("made", {
        mentorMessage: "Takvimden oluşturuldu",
        supportArea: "Demo",
        summary: "Demo",
        acceptedAt: "2026-09-01T10:00:00Z",
      }),
    );

    expect(chatEntries(thread, UserRole.Mentor)).toEqual([
      expect.objectContaining({ event: ChatEvent.MeetingPlanned }),
    ]);
    expect(lastWrittenRequest(thread)).toBeNull();
  });

  it("tells the closed one as a cancelled meeting, not as a refused request", () => {
    const thread = chatThread(
      UserRole.Mentee,
      chat("made", {
        status: MentorshipRequestStatus.Declined,
        mentorMessage: "Takvimden oluşturuldu",
        supportArea: "Demo",
        summary: "Demo",
      }),
    );

    expect(chatEntries(thread, UserRole.Mentee)).toEqual([
      expect.objectContaining({ event: ChatEvent.MeetingPlanned }),
      expect.objectContaining({ event: ChatEvent.MeetingCancelled }),
    ]);
  });

  it("asks for no answer where the mentee can no longer write", () => {
    const thread = chatThread(
      UserRole.Mentee,
      chat("waiting", {
        status: MentorshipRequestStatus.MoreInfoRequested,
        takesMessages: false,
        messages: [question("q", "2026-09-03T10:00:00Z")],
      }),
    );

    expect(openQuestions(thread)).toEqual([]);
  });

  it("offers only the last question of a request that still waits for an answer", () => {
    const thread = chatThread(
      UserRole.Mentee,
      chat("answered", {
        createdAt: "2026-09-01T09:00:00Z",
        messages: [question("q0", "2026-09-01T10:00:00Z")],
      }),
      chat("waiting", {
        supportArea: "Yatırım",
        status: MentorshipRequestStatus.MoreInfoRequested,
        createdAt: "2026-09-03T09:00:00Z",
        messages: [
          question("q1", "2026-09-03T10:00:00Z"),
          question("q2", "2026-09-04T10:00:00Z"),
        ],
      }),
    );

    expect(
      chatEntries(thread, UserRole.Mentee).flatMap((entry) =>
        entry.kind === ChatEntryKind.Message
          ? [[entry.id, entry.question?.requestId, entry.question?.isOpen]]
          : [],
      ),
    ).toEqual([
      ["q0", "answered", false],
      ["q1", "waiting", false],
      ["q2", "waiting", true],
    ]);
    expect(openQuestions(thread)).toEqual([
      { requestId: "waiting", topic: "Yatırım", isOpen: true },
    ]);
  });
});

describe("canPlanMeeting", () => {
  const NOW = new Date("2026-09-20T12:00:00Z");
  const thread = chatThread(
    UserRole.Mentee,
    chat("first", { createdAt: "2026-09-01T09:00:00Z" }),
    chat("second", { createdAt: "2026-09-10T09:00:00Z" }),
  );
  const meeting = (scheduledAt: string, overrides = {}) =>
    menteeMeetingFixture({
      mentorshipRequestId: "first",
      mentorId: "mentor-1",
      scheduledAt,
      ...overrides,
    });

  it.each([
    ["none was ever planned", [], true],
    ["the last one is over", [meeting("2026-09-19T12:00:00Z")], true],
    ["one is ahead", [meeting("2026-09-21T12:00:00Z")], false],
    ["one is running", [meeting("2026-09-20T11:45:00Z")], false],
    [
      "the next one was cancelled",
      [meeting("2026-09-21T12:00:00Z", { status: MeetingStatus.Cancelled })],
      true,
    ],
    [
      "the one ahead is a teammate's",
      [meeting("2026-09-21T12:00:00Z", { mentorshipRequestId: "teammate" })],
      true,
    ],
    [
      "the one ahead names no request, beside a past one that does",
      [
        meeting("2026-09-19T12:00:00Z"),
        meeting("2026-09-21T12:00:00Z", { mentorshipRequestId: null }),
      ],
      false,
    ],
    ["the meetings are not known", undefined, false],
  ])("when %s", (_case, meetings, expected) => {
    expect(canPlanMeeting(meetings, thread, NOW)).toBe(expected);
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
      chat("other", {
        requesterId: "mentee-2",
        requesterName: "Can Er",
        organizationName: "Döngü",
        mentorName: "Barış Öztürk",
      }),
    ],
    UserRole.Mentor,
    "mentor-1",
  );
  const found = (
    query: string,
    role: MessagingRole = UserRole.Mentor,
    topicLabel = (value: string) => value,
  ) =>
    searchThreads(threads, query, role, topicLabel).map((thread) => thread.key);

  it("shows every chat without a search", () => {
    expect(found("  ")).toEqual(["mentee-1", "mentee-2"]);
  });

  it.each([
    ["the person", "gamze"],
    ["the startup", "ATLAS"],
    ["the topic of an older request", "strateji"],
    ["an older request's summary", "fiyatlama"],
    ["a message", "rakip"],
  ])("finds the chat by %s", (_, query) => {
    expect(found(query)).toEqual(["mentee-1"]);
  });

  it("finds a topic by its name in the page's language", () => {
    expect(
      found("invest", UserRole.Mentor, (value) =>
        value === "Yatırım" ? "Investment" : value,
      ),
    ).toEqual(["mentee-1"]);
  });

  it.each(["ipek", "İPEK", "IPEK"])("finds İpek by %s", (query) => {
    const ipek = chatThread(
      UserRole.Mentee,
      chat("i", { mentorName: "İpek Işık" }),
    );

    expect(
      searchThreads([ipek], query, UserRole.Mentee, (value) => value),
    ).toHaveLength(1);
  });

  it("does not match the viewer's own name or the machine-readable slot line", () => {
    expect(found("barış")).toEqual([]);
    expect(found("barış", UserRole.Mentee)).toHaveLength(2);
    expect(found("gamze", UserRole.Mentee)).toEqual([]);
    expect(found("proposedSlots")).toEqual([]);
  });
});
