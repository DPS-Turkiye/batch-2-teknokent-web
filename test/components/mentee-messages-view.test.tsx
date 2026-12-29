import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MenteeMessagesView } from "@/components/mentee-messages-view";
import { useMenteeMessages } from "@/hooks/use-mentee-messages";
import {
  MentorshipRequestMessageType,
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import {
  chatEntries,
  mentorshipThreads,
  type MentorshipThread,
} from "@/lib/mentorship-messages";
import { chatMessage, chatThread } from "@test/fixtures/chat-threads";
import {
  coordinatorConversation,
  coordinatorMessage,
  programThreadsStub,
} from "@test/fixtures/coordinator-conversations";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";
import {
  myAnnouncementsStub,
  programAnnouncement,
} from "@test/fixtures/program-announcements";
import { idleMutation } from "@test/mocks/query-results";
import { InLocale } from "@test/test-utils";

vi.mock("@/components/hoc/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
const openDocument = vi.fn<(documentId: string) => Promise<void>>();
vi.mock("@/hooks/use-startup-documents", () => ({
  useOpenDocument: () => openDocument,
}));
let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useSearchParams: () => search,
}));
vi.mock("@/hooks/use-mentee-messages", () => ({
  useMenteeMessages: vi.fn(),
}));

vi.mock("@/components/mentors/plan-with-mentor-dialog", () => ({
  PlanWithMentorDialog: ({ mentorId }: { mentorId: string }) => (
    <p>plan with {mentorId}</p>
  ),
}));

const select = vi.fn<(key: string) => void>();
const openProgramThread = vi.fn<(id: string) => void>();
const openPlanning = vi.fn();
const startAnswer = vi.fn<Messages["answer"]["start"]>();
const cancelAnswer = vi.fn();

type Messages = ReturnType<typeof useMenteeMessages>;

/** One chat with an accepted mentorship, open, and what `overrides` changes about it. */
function mockMessages(
  overrides: Partial<Messages> = {},
  thread: MentorshipThread = chatThread(
    UserRole.Mentee,
    menteeRequestFixture({ status: MentorshipRequestStatus.Accepted }),
  ),
) {
  vi.mocked(useMenteeMessages).mockReturnValue({
    active: thread,
    answer: {
      question: null,
      start: startAnswer,
      cancel: cancelAnswer,
      finish: vi.fn(),
    },
    canPlan: false,
    canWrite: true,
    entries: chatEntries(thread, UserRole.Mentee),
    isActiveMentorship: true,
    threads: [thread],
    error: null,
    fileUpload: idleMutation(),
    isLoading: false,
    messageForm: {
      reply: "",
      setReply: vi.fn<Messages["messageForm"]["setReply"]>(),
      sendReply: vi.fn<Messages["messageForm"]["sendReply"]>(),
      isSending: false,
      error: null,
    },
    planning: null,
    openPlanning,
    closePlanning: vi.fn(),
    programThreads: programThreadsStub(),
    announcements: myAnnouncementsStub(),
    openProgramThread,
    openAnnouncements: vi.fn<Messages["openAnnouncements"]>(),
    select,
    viewerUserId: "mentee-1",
    ...overrides,
  });
}

function withMessages(...messages: MentorshipRequest["messages"]) {
  return chatThread(UserRole.Mentee, menteeRequestFixture({ messages }));
}

describe("MenteeMessagesView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    search = new URLSearchParams();
  });

  it("reads in English", () => {
    mockMessages();
    render(
      <InLocale locale="en">
        <MenteeMessagesView />
      </InLocale>,
    );

    expect(screen.getByText("Active mentorship")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("Search mentors or topics…"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("shows each side's file on its own side and opens it", async () => {
    const file = (id: string, authorId: string, fileName: string) =>
      chatMessage(id, "2026-11-14T09:00:00Z", {
        authorId,
        body: `Dosya paylaşıldı: ${fileName}`,
        documentId: `document-${id}`,
        fileName,
      });
    mockMessages(
      {},
      withMessages(
        file("m1", "mentee-1", "benim.pdf"),
        file("m2", "mentor-1", "onun.xlsx"),
      ),
    );
    render(<MenteeMessagesView />);

    const own = screen.getByRole("button", {
      name: "benim.pdf dosyasını aç veya indir",
    });
    const theirs = screen.getByRole("button", {
      name: "onun.xlsx dosyasını aç veya indir",
    });
    expect(own.closest("article")).toHaveClass("items-end");
    expect(theirs.closest("article")).toHaveClass("items-start");

    await userEvent.click(theirs);
    own.focus();
    await userEvent.keyboard("{Enter}");
    expect(openDocument.mock.calls).toEqual([["document-m2"], ["document-m1"]]);
  });

  it("keeps the text of a file message that cannot be opened", () => {
    mockMessages(
      {},
      withMessages(
        chatMessage("m1", "2026-11-14T09:00:00Z", {
          body: "Dosya paylaşıldı: eski.pdf",
        }),
      ),
    );
    render(<MenteeMessagesView />);

    expect(
      within(screen.getByRole("main")).getByText("Dosya paylaşıldı: eski.pdf", {
        selector: "p",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /dosyasını aç/ }),
    ).not.toBeInTheDocument();
  });

  it("marks the open conversation, without an unread badge once it is read", () => {
    mockMessages(
      {},
      chatThread(
        UserRole.Mentee,
        menteeRequestFixture({
          menteeReadAt: "2026-11-14T10:00:00Z",
          messages: [chatMessage("m1", "2026-11-14T09:00:00Z")],
        }),
      ),
    );
    render(<MenteeMessagesView />);

    const row = screen.getByRole("button", { name: /Barış Öztürk/ });
    expect(row).toHaveAttribute("aria-current", "true");
    expect(within(row).queryByRole("img")).not.toBeInTheDocument();
  });

  it("lists a mentor once and shows all their requests in one chat, without tabs", async () => {
    const user = userEvent.setup();
    const both = chatThread(
      UserRole.Mentee,
      menteeRequestFixture({
        id: "r1",
        supportArea: "Strateji",
        createdAt: "2026-11-13T09:00:00Z",
        acceptedAt: "2026-11-13T10:00:00Z",
        messages: [chatMessage("m1", "2026-11-14T09:00:00Z")],
      }),
      menteeRequestFixture({
        id: "r2",
        supportArea: "Yatırım",
        createdAt: "2026-11-15T08:00:00Z",
        messages: [chatMessage("m2", "2026-11-15T09:00:00Z")],
      }),
    );
    const other = mentorshipThreads(
      [menteeRequestFixture({ mentorId: "mentor-2", mentorName: "Can Demir" })],
      UserRole.Mentee,
      "mentee-1",
    );
    mockMessages({ threads: [both, ...other] }, both);
    render(<MenteeMessagesView />);

    const list = within(screen.getByRole("complementary"));
    const row = list.getByRole("button", {
      name: /Barış Öztürk.*Mesaj m2.*2 okunmamış mesaj/,
    });
    expect(row).toHaveAttribute("aria-current", "true");
    expect(list.getAllByRole("button")).toHaveLength(2);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

    const chat = screen.getByRole("main").textContent;
    const told = [
      "Yeni talep: Strateji · 13 Kas",
      "Talep kabul edildi · 13 Kas",
      "Mesaj m1",
      "Yeni talep: Yatırım · 15 Kas",
      "Mesaj m2",
    ].map((text) => chat.lastIndexOf(text));
    expect(told).toEqual([...told].sort((left, right) => left - right));
    expect(told).not.toContain(-1);

    await user.type(
      screen.getByPlaceholderText("Mentor veya konu ara…"),
      "strateji",
    );
    await user.click(list.getByRole("button"));
    expect(select).toHaveBeenLastCalledWith("mentor-1");
  });

  it("shows which request a question is about and starts the answer from it", async () => {
    const user = userEvent.setup();
    const asked = chatThread(
      UserRole.Mentee,
      menteeRequestFixture({
        id: "r1",
        supportArea: "Yatırım",
        status: MentorshipRequestStatus.MoreInfoRequested,
        messages: [
          chatMessage("q", "2026-11-14T09:00:00Z", {
            messageType: MentorshipRequestMessageType.MentorQuestion,
          }),
        ],
      }),
    );
    mockMessages({}, asked);
    const { rerender } = render(<MenteeMessagesView />);

    await user.click(
      screen.getByRole("button", {
        name: "Yanıtla: Yatırım talebi için soru",
      }),
    );
    expect(startAnswer).toHaveBeenCalledWith("r1");
    expect(screen.getByPlaceholderText("Mesaj yaz…")).toHaveFocus();

    mockMessages(
      {
        answer: {
          question: { requestId: "r1", topic: "Yatırım", isOpen: true },
          start: startAnswer,
          cancel: cancelAnswer,
          finish: vi.fn(),
        },
      },
      asked,
    );
    rerender(<MenteeMessagesView />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Yatırım talebinin sorusunu yanıtlıyorsun.",
    );
    await user.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(cancelAnswer).toHaveBeenCalledTimes(1);
  });

  it("opens on the newest entry, again after the announcements covered the chat", () => {
    const jumps = vi.fn();
    const scrollTop = vi
      .spyOn(Element.prototype, "scrollTop", "set")
      .mockImplementation(jumps);
    try {
      mockMessages();
      const { rerender } = render(<MenteeMessagesView />);
      expect(jumps).toHaveBeenCalledTimes(1);

      rerender(<MenteeMessagesView />);
      expect(jumps).toHaveBeenCalledTimes(1);

      mockMessages({
        programThreads: programThreadsStub({
          active: coordinatorConversation(),
        }),
      });
      rerender(<MenteeMessagesView />);
      jumps.mockClear();
      mockMessages();
      rerender(<MenteeMessagesView />);
      expect(jumps).toHaveBeenCalledTimes(1);
    } finally {
      scrollTop.mockRestore();
    }
  });

  it("tells how to write again instead of the composer when the chat is only readable", () => {
    mockMessages({ canWrite: false, isActiveMentorship: false });
    render(<MenteeMessagesView />);

    expect(
      screen.getByText("Yeni bir talep gönderince tekrar yazabilirsin."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Gönder" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Aktif Mentorluk")).not.toBeInTheDocument();
  });

  it("offers Görüşme planla only when a meeting can be planned, and opens its popup", async () => {
    const user = userEvent.setup();
    mockMessages();
    const { rerender } = render(<MenteeMessagesView />);
    const button = () =>
      screen.queryByRole("button", { name: "Görüşme planla" });
    expect(button()).not.toBeInTheDocument();

    mockMessages({ canPlan: true });
    rerender(<MenteeMessagesView />);
    await user.click(screen.getByRole("button", { name: "Görüşme planla" }));
    expect(openPlanning).toHaveBeenCalledTimes(1);

    mockMessages({ planning: { mentorId: "mentor-1", previous: null } });
    rerender(<MenteeMessagesView />);
    expect(screen.getByText("plan with mentor-1")).toBeInTheDocument();
  });

  it("shows the mentorship thread when no program thread is open", () => {
    mockMessages();
    render(<MenteeMessagesView />);

    expect(
      screen.getByRole("heading", { name: "Barış Öztürk" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Program")).not.toBeInTheDocument();
  });

  it("lists coordinator threads and opens one in place of the mentorship", async () => {
    const user = userEvent.setup();
    const thread = coordinatorConversation();
    mockMessages({
      programThreads: programThreadsStub({
        threads: [thread],
        openId: thread.id,
        active: thread,
        messages: [coordinatorMessage({ body: "Demo Day tarihi belli oldu" })],
      }),
    });
    render(<MenteeMessagesView />);

    expect(
      screen.getByRole("heading", { name: "METU Stars 2026" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Demo Day tarihi belli oldu")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Barış Öztürk" }),
    ).not.toBeInTheDocument();

    const list = screen.getByRole("complementary");
    await user.click(
      within(list).getByRole("button", { name: /METU Stars 2026/ }),
    );
    expect(openProgramThread).toHaveBeenCalledWith(thread.id);

    await user.click(
      within(list).getByRole("button", { name: /Barış Öztürk/ }),
    );
    expect(select).toHaveBeenCalledWith("mentor-1");
  });

  it("shows the program's announcements read-only", async () => {
    const user = userEvent.setup();
    const openAnnouncements = vi.fn<Messages["openAnnouncements"]>();
    const announcement = programAnnouncement();
    const thread = {
      programId: "program-1",
      programName: "METU Stars 2026",
      individualProgram: false,
      latest: announcement,
      announcements: [announcement],
    };
    mockMessages({
      announcements: myAnnouncementsStub({
        threads: [thread],
        openProgramId: "program-1",
        active: thread,
      }),
      openAnnouncements,
    });
    render(<MenteeMessagesView />);

    expect(
      screen.getByRole("heading", { name: "METU Stars 2026 — Duyuru" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Duyuru")).not.toBeInTheDocument();
    await user.click(
      within(screen.getByRole("complementary")).getByRole("button", {
        name: /METU Stars 2026 — Duyuru/,
      }),
    );
    expect(openAnnouncements).toHaveBeenCalledWith("program-1");
  });

  it.each([
    ["conversation=conversation-1", ["conversation-1", null]],
    ["request=r1", [null, "r1"]],
  ])("opens the chat a notification links to by %s", (query, expected) => {
    search = new URLSearchParams(query);
    mockMessages();
    render(<MenteeMessagesView />);

    expect(useMenteeMessages).toHaveBeenCalledWith(...expected);
  });
});
