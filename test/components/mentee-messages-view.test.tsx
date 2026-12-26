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
import { mentorshipThreads, topicTabs } from "@/lib/mentorship-messages";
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

const select = vi.fn<(id: string) => void>();
const openProgramThread = vi.fn<(id: string) => void>();

type Messages = ReturnType<typeof useMenteeMessages>;

function threadsOf(...requests: MentorshipRequest[]) {
  return mentorshipThreads(requests, UserRole.Mentee);
}

function mockMessages(overrides: Partial<Messages> = {}) {
  const request = menteeRequestFixture({
    id: "r1",
    mentorName: "Barış Öztürk",
    status: MentorshipRequestStatus.Accepted,
    messages: [],
  });
  vi.mocked(useMenteeMessages).mockReturnValue({
    active: request,
    activeId: "r1",
    activeThread: threadsOf(request)[0] ?? null,
    threads: threadsOf(request),
    topics: [],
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
    programThreads: programThreadsStub(),
    announcements: myAnnouncementsStub(),
    openProgramThread,
    openAnnouncements: vi.fn<Messages["openAnnouncements"]>(),
    select,
    viewerUserId: "mentee-1",
    ...overrides,
  });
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
    const file = (id: string, authorId: string, fileName: string) => ({
      id,
      authorId,
      authorName: "Yazan",
      messageType: MentorshipRequestMessageType.MentorMessage,
      body: `Dosya paylaşıldı: ${fileName}`,
      createdAt: "2026-11-14T09:00:00Z",
      documentId: `document-${id}`,
      fileName,
    });
    mockMessages({
      active: menteeRequestFixture({
        messages: [
          file("m1", "mentee-1", "benim.pdf"),
          file("m2", "mentor-1", "onun.xlsx"),
        ],
      }),
    });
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
    mockMessages({
      active: menteeRequestFixture({
        messages: [
          {
            id: "m1",
            authorId: "someone",
            authorName: "Yazan",
            messageType: MentorshipRequestMessageType.MentorMessage,
            body: "Dosya paylaşıldı: eski.pdf",
            createdAt: "2026-11-14T09:00:00Z",
          },
        ],
      }),
    });
    render(<MenteeMessagesView />);

    expect(
      within(screen.getByRole("main")).getByText("Dosya paylaşıldı: eski.pdf"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /dosyasını aç/ }),
    ).not.toBeInTheDocument();
  });

  it("marks the open conversation, without an unread badge once it is read", () => {
    const request = menteeRequestFixture({
      id: "r1",
      mentorName: "Barış Öztürk",
      status: MentorshipRequestStatus.Accepted,
      menteeReadAt: "2026-11-14T10:00:00Z",
      messages: [
        {
          id: "m1",
          authorId: "mentor-1",
          authorName: "Barış Öztürk",
          messageType: MentorshipRequestMessageType.MentorMessage,
          body: "Görüşmeden önce sunumu paylaşır mısın?",
          createdAt: "2026-11-14T09:00:00Z",
        },
      ],
    });
    const threads = threadsOf(request);
    mockMessages({
      active: request,
      activeThread: threads[0] ?? null,
      threads,
    });
    render(<MenteeMessagesView />);

    const row = screen.getByRole("button", { name: /Barış Öztürk/ });
    expect(row).toHaveAttribute("aria-current", "true");
    expect(within(row).queryByRole("img")).not.toBeInTheDocument();
  });

  it("lists a mentor once, with a tab per topic and the unread of all of them", async () => {
    const user = userEvent.setup();
    const message = (id: string, createdAt: string) => ({
      id,
      authorId: "mentor-1",
      authorName: "Barış Öztürk",
      messageType: MentorshipRequestMessageType.MentorMessage,
      body: `Mesaj ${id}`,
      createdAt,
    });
    const strategy = menteeRequestFixture({
      id: "r1",
      supportArea: "Strateji",
      messages: [message("m1", "2026-11-14T09:00:00Z")],
    });
    const funding = menteeRequestFixture({
      id: "r2",
      supportArea: "Yatırım",
      messages: [message("m2", "2026-11-15T09:00:00Z")],
    });
    const threads = threadsOf(strategy, funding);
    mockMessages({
      active: funding,
      activeId: "r2",
      activeThread: threads[0] ?? null,
      threads,
      topics: topicTabs([funding, strategy], "r2", UserRole.Mentee, {
        locale: "tr",
        topicLabel: (value) => value,
      }),
    });
    render(<MenteeMessagesView />);

    const list = within(screen.getByRole("complementary"));
    expect(
      list.getByRole("button", {
        name: /Barış Öztürk.*Yatırım.*Mesaj m2.*2 okunmamış mesaj/,
      }),
    ).toHaveAttribute("aria-current", "true");
    expect(list.getAllByRole("button")).toHaveLength(1);

    const topics = within(screen.getByRole("navigation", { name: "Konular" }));
    await user.click(topics.getByRole("button", { name: /^Strateji/ }));
    expect(select).toHaveBeenCalledWith("r1");

    await user.type(
      screen.getByPlaceholderText("Mentor veya konu ara…"),
      "strateji",
    );
    await user.click(list.getByRole("button", { name: /Mesaj m1/ }));
    expect(select).toHaveBeenLastCalledWith("r1");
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
    expect(select).toHaveBeenCalledWith("r1");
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

  it("passes the thread a notification links to", () => {
    search = new URLSearchParams("conversation=conversation-1");
    mockMessages();
    render(<MenteeMessagesView />);

    expect(useMenteeMessages).toHaveBeenCalledWith("conversation-1");
  });
});
