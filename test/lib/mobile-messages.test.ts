import { describe, expect, it } from "vitest";

import {
  CoordinatorConversationCounterpart,
  type CoordinatorConversation,
} from "@/interfaces/coordinator-conversation";
import {
  MentorshipRequestMessageType,
  MentorshipRequestStatus,
  type RequestMessage,
} from "@/interfaces/mentorship-request";
import { MobileChatItemKind } from "@/interfaces/mobile";
import { UserRole } from "@/interfaces/session";
import {
  mentorshipUnreadCount,
  type MessagingRole,
} from "@/lib/mentorship-messages";
import {
  groupedMentorshipConversations,
  mentorshipChatItems,
  mentorshipChatSubtitle,
  mentorshipConversation,
  newestFirst,
  nextMeetingStrip,
  programChatItems,
  programConversation,
  searchConversations,
} from "@/lib/mobile-messages";
import { chatThread } from "@test/fixtures/chat-threads";
import {
  menteeMeetingFixture,
  menteeRequestFixture,
} from "@test/fixtures/mentee-home";
import { mobileTexts } from "@test/mobile-texts";

const NOW = new Date(2026, 8, 25, 12, 0);
const TR = mobileTexts("tr");
const EN = mobileTexts("en");
const MENTOR = "mentor-1";
const MENTEE = "mentee-1";

function message(
  id: string,
  authorId: string,
  createdAt: string,
  body = "Merhaba",
): RequestMessage {
  return {
    id,
    authorId,
    authorName: authorId === MENTOR ? "Barış Öztürk" : "Gamze Kozak",
    messageType:
      authorId === MENTOR
        ? MentorshipRequestMessageType.MentorMessage
        : MentorshipRequestMessageType.MenteeMessage,
    body,
    createdAt,
  };
}

function request(overrides = {}) {
  return menteeRequestFixture({
    status: MentorshipRequestStatus.Accepted,
    requesterName: "Gamze Kozak",
    organizationName: "Atlas AI",
    messages: [
      message("a", MENTEE, "2026-09-24T09:00:00Z"),
      message("b", MENTOR, "2026-09-24T10:00:00Z"),
      message(
        "c",
        MENTOR,
        "2026-09-25T08:00:00Z",
        "Dosya paylaşıldı: plan.pdf",
      ),
    ],
    ...overrides,
  });
}

function row(role: MessagingRole, overrides = {}) {
  return mentorshipConversation(
    chatThread(role, request(overrides)),
    role,
    TR,
    NOW,
  );
}

function programThread(
  overrides: Partial<CoordinatorConversation> = {},
): CoordinatorConversation {
  return {
    id: "p1",
    programId: "program-1",
    programName: "METU Stars",
    counterpartType: CoordinatorConversationCounterpart.Team,
    counterpartId: "org-1",
    counterpartName: "Atlas AI",
    coordinatorId: "coordinator-1",
    coordinatorName: "Burcu Şen",
    lastMessagePreview: "Ara rapor teslimi yaklaşıyor.",
    lastMessageAt: "2026-09-23T09:00:00Z",
    unread: true,
    unreadCount: 2,
    otherSideReadAt: null,
    ...overrides,
  };
}

describe("mentorshipUnreadCount", () => {
  it("counts the mentor's messages after the team last read the thread", () => {
    const read = request({ menteeReadAt: "2026-09-24T12:00:00Z" });

    expect(mentorshipUnreadCount(read, UserRole.Mentee)).toBe(1);
  });

  it("counts the team's messages for the mentor, all of them when never read", () => {
    expect(mentorshipUnreadCount(request(), UserRole.Mentor)).toBe(1);
    expect(
      mentorshipUnreadCount(
        request({ mentorReadAt: "2026-09-24T09:30:00Z" }),
        UserRole.Mentor,
      ),
    ).toBe(0);
  });
});

describe("mentorshipConversation", () => {
  it("names the mentor for a mentee and shows a shared file as its name", () => {
    expect(
      row(UserRole.Mentee, { menteeReadAt: "2026-09-24T12:00:00Z" }),
    ).toMatchObject({
      name: "Barış Öztürk",
      tag: "Mentor",
      preview: "📎 plan.pdf",
      unreadCount: 1,
      href: "/m/messages/mentorship/r1",
    });
  });

  it("shows the request's topic for a chat with no messages yet", () => {
    expect(row(UserRole.Mentee, { messages: [] }).preview).toBe(
      "Teknik ekip kurulumu",
    );
  });

  it("names the person for a mentor, with their startup beside it", () => {
    expect(row(UserRole.Mentor)).toMatchObject({
      name: "Gamze Kozak",
      tag: "Atlas AI",
      isStartup: true,
    });
    expect(row(UserRole.Mentor, { organizationName: null }).tag).toBe("");
    expect(row(UserRole.Mentor, { requesterName: undefined })).toMatchObject({
      name: "Atlas AI",
      tag: "",
    });
  });
});

describe("programConversation", () => {
  it("shows the program with the server's unread count", () => {
    expect(programConversation(programThread(), TR, NOW)).toMatchObject({
      name: "METU Stars",
      tag: "Program",
      unreadCount: 2,
      href: "/m/messages/program/p1",
    });
  });

  it("says when an empty program thread has no messages, in English too", () => {
    const empty = programThread({ lastMessagePreview: null });
    expect(programConversation(empty, TR, NOW).preview).toBe("Henüz mesaj yok");
    expect(programConversation(empty, EN, NOW).preview).toBe("No messages yet");
  });

  it("falls back to one unread when an older server sends only the flag", () => {
    const { unreadCount: _unreadCount, ...olderThread } = programThread();
    expect(programConversation(olderThread, TR, NOW).unreadCount).toBe(1);
  });

  it("names a thread whose program the server could not resolve as Program", () => {
    const orphan = programThread({ programName: null, coordinatorName: null });
    expect(programConversation(orphan, TR, NOW)).toMatchObject({
      name: "Program",
      initials: "P",
    });
  });
});

describe("newestFirst and searchConversations", () => {
  it("orders by the last message and finds names regardless of Turkish case", () => {
    const list = newestFirst([
      programConversation(programThread(), TR, NOW),
      row(UserRole.Mentee),
    ]);

    expect(list.map((item) => item.name)).toEqual([
      "Barış Öztürk",
      "METU Stars",
    ]);
    expect(
      searchConversations(list, "BARIŞ", "tr").map((item) => item.name),
    ).toEqual(["Barış Öztürk"]);
    expect(searchConversations(list, "  ", "tr")).toHaveLength(2);
  });

  it("finds a mentor's chat by the startup too, but not a mentee's by its tag", () => {
    expect(
      searchConversations([row(UserRole.Mentor)], "atlas", "tr"),
    ).toHaveLength(1);
    expect(
      searchConversations([row(UserRole.Mentee)], "mentor", "tr"),
    ).toHaveLength(0);
  });
});

describe("one chat over several requests", () => {
  const older = request({
    id: "r-old",
    supportArea: "Strateji",
    createdAt: "2026-09-02T10:00:00Z",
    menteeReadAt: null,
    mentorReadAt: "2026-09-20T12:00:00Z",
    messages: [message("x", MENTEE, "2026-09-20T09:00:00Z", "Eski konu")],
  });
  const newer = request({ id: "r-new", createdAt: "2026-09-22T10:00:00Z" });

  it("shows one row per mentor, linked by the newest request, with the unread of all", () => {
    expect(
      groupedMentorshipConversations(
        [older, newer, request({ id: "mate", requesterId: "mentee-2" })],
        UserRole.Mentee,
        MENTEE,
        TR,
        NOW,
      ),
    ).toEqual([expect.objectContaining({ id: "r-new", unreadCount: 2 })]);
  });

  it("merges both requests' messages by date, each ticked by its own read mark", () => {
    const items = mentorshipChatItems(
      chatThread(UserRole.Mentee, newer, older),
      UserRole.Mentee,
      MENTEE,
      "tr",
      NOW,
    );

    expect(
      items.flatMap((item) =>
        item.kind === MobileChatItemKind.Message
          ? [[item.id, item.read]]
          : item.kind === MobileChatItemKind.Event
            ? [[item.id]]
            : [],
      ),
    ).toEqual([
      ["r-old:requested"],
      ["x", true],
      ["r-new:requested"],
      ["a", false],
      ["b", false],
      ["c", false],
    ]);
  });

  it("hides the machine-readable slot line from previews and bubbles", () => {
    const proposal = {
      messages: [
        message(
          "p",
          MENTOR,
          "2026-09-24T09:00:00Z",
          "Mentörün önerdiği saatler: 10 Eylül · 17:00\nproposedSlots:2026-09-10T17:00",
        ),
      ],
    };

    expect(row(UserRole.Mentee, proposal).preview).toBe(
      "Mentörün önerdiği saatler: 10 Eylül · 17:00",
    );
    expect(
      mentorshipChatItems(
        chatThread(UserRole.Mentee, request(proposal)),
        UserRole.Mentee,
        MENTEE,
        "tr",
        NOW,
      ).at(-1),
    ).toMatchObject({ body: "Mentörün önerdiği saatler: 10 Eylül · 17:00" });
  });
});

describe("mentorshipChatItems", () => {
  it("adds a day separator per day and ticks only the viewer's messages the other side has read", () => {
    const items = mentorshipChatItems(
      chatThread(
        UserRole.Mentee,
        request({ mentorReadAt: "2026-09-24T09:30:00Z" }),
      ),
      UserRole.Mentee,
      MENTEE,
      "tr",
      NOW,
    );

    expect(items.map((item) => item.kind)).toEqual([
      MobileChatItemKind.Day,
      MobileChatItemKind.Event,
      MobileChatItemKind.Day,
      MobileChatItemKind.Message,
      MobileChatItemKind.Message,
      MobileChatItemKind.Day,
      MobileChatItemKind.Message,
    ]);
    const [, , , mine, theirs, today, file] = items;
    expect(mine).toMatchObject({ mine: true, read: true });
    expect(theirs).toMatchObject({ mine: false, read: false });
    expect(today).toMatchObject({ label: "Bugün" });
    expect(file).toMatchObject({ fileName: "plan.pdf", documentId: null });

    const english = mentorshipChatItems(
      chatThread(UserRole.Mentee, request()),
      UserRole.Mentee,
      MENTEE,
      "en",
      NOW,
    );
    expect(english[5]).toMatchObject({ label: "Today" });
  });

  it("carries the id of a file that can be opened", () => {
    const items = mentorshipChatItems(
      chatThread(
        UserRole.Mentee,
        request({
          messages: [
            {
              ...message(
                "a",
                MENTOR,
                "2026-09-25T08:00:00Z",
                "Dosya paylaşıldı: plan.pdf",
              ),
              documentId: "document-1",
              fileName: "plan.pdf",
            },
          ],
        }),
      ),
      UserRole.Mentee,
      MENTEE,
      "tr",
      NOW,
    );

    expect(items.at(-1)).toMatchObject({
      mine: false,
      fileName: "plan.pdf",
      documentId: "document-1",
    });
  });
});

describe("programChatItems", () => {
  it("ticks the viewer's messages up to the other side's read mark", () => {
    const items = programChatItems(
      [
        {
          id: "m1",
          senderId: MENTEE,
          senderName: "Gamze Kozak",
          mine: true,
          body: "Teşekkürler",
          createdAt: "2026-09-25T08:00:00Z",
        },
        {
          id: "m2",
          senderId: MENTEE,
          senderName: "Gamze Kozak",
          mine: true,
          body: "Bir sorum var",
          createdAt: "2026-09-25T09:00:00Z",
        },
      ],
      "2026-09-25T08:30:00Z",
      "tr",
      NOW,
    );

    const messages = items.filter(
      (item) => item.kind === MobileChatItemKind.Message,
    );
    expect(messages.map((item) => "read" in item && item.read)).toEqual([
      true,
      false,
    ]);
  });
});

describe("chat header and meeting strip", () => {
  it("describes the chat from the viewer's side", () => {
    expect(mentorshipChatSubtitle(row(UserRole.Mentee))).toBe("Mentor");
    expect(mentorshipChatSubtitle(row(UserRole.Mentor))).toBe("Atlas AI");
    expect(
      mentorshipChatSubtitle(row(UserRole.Mentor), "METU Stars 2026"),
    ).toBe("Atlas AI · METU Stars 2026");
  });

  it("names the day of the next meeting", () => {
    const meeting = menteeMeetingFixture({
      scheduledAt: new Date(2026, 8, 26, 14, 0).toISOString(),
    });

    expect(nextMeetingStrip(meeting, TR, NOW)).toBe(
      "Sıradaki görüşme: Yarın 14:00",
    );
    expect(nextMeetingStrip(meeting, EN, NOW)).toBe(
      "Next meeting: Tomorrow 02:00 PM",
    );
  });
});
