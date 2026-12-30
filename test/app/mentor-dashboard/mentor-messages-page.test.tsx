import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import MentorMessagesPage from "@/app/mentor-dashboard/messages/page";
import { useMentorMessages } from "@/hooks/use-mentor-messages";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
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
import { MentorshipFormat } from "@/types/mentor-request";
import { chatMessage, chatThread } from "@test/fixtures/chat-threads";
import {
  coordinatorConversation,
  coordinatorMessage,
  programThreadsStub,
} from "@test/fixtures/coordinator-conversations";
import { myAnnouncementsStub } from "@test/fixtures/program-announcements";
import { idleMutation } from "@test/mocks/query-results";
import { InLocale } from "@test/test-utils";

vi.mock("@/components/hoc/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/hooks/use-mentor-messages", () => ({
  useMentorMessages: vi.fn(),
}));

vi.mock("@/components/mentor-dashboard/plan-with-mentee-dialog", () => ({
  PlanWithMenteeDialog: ({ request }: { request: MentorshipRequest }) => (
    <p>plan for {request.id}</p>
  ),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/hooks/use-profile-picture-links", () => ({
  useMenteePictureHref:
    () =>
    ({ userId, organizationId }: { userId: string; organizationId: string }) =>
      organizationId === "org-r1" ? `/people/${userId}` : null,
}));

const VIEWER = "mentor-1";

function conversation(
  id: string,
  organizationName: string,
  requesterName: string,
  overrides: Partial<MentorshipRequest> = {},
): MentorshipRequest {
  return {
    id,
    requesterId: `mentee-${id}`,
    requesterName,
    organizationId: `org-${id}`,
    organizationName,
    mentorId: VIEWER,
    mentorName: "Nihan Öztürk",
    mentorshipFormat: MentorshipFormat.SingleMeeting,
    supportArea: "Product & UX Design",
    summary: "Onboarding akışı",
    status: MentorshipRequestStatus.Accepted,
    mentorMessage: null,
    rejectionReason: null,
    createdAt: "2026-09-08T09:00:00.000Z",
    messages: [
      {
        id: `${id}-m1`,
        authorId: `mentee-${id}`,
        authorName: requesterName,
        messageType: MentorshipRequestMessageType.MenteeMessage,
        body: "Yeni prototipi yükledim.",
        createdAt: "2026-09-08T09:58:00.000Z",
      },
      {
        id: `${id}-m2`,
        authorId: VIEWER,
        authorName: "Nihan",
        messageType: MentorshipRequestMessageType.MentorMessage,
        body: "Baktım, yarın konuşalım.",
        createdAt: "2026-09-08T10:06:00.000Z",
      },
    ],
    recommendationSnapshot: null,
    ...overrides,
  };
}

const openDocument = vi.fn<(documentId: string) => Promise<void>>();
vi.mock("@/hooks/use-startup-documents", () => ({
  useOpenDocument: () => openDocument,
}));

type MentorMessages = ReturnType<typeof useMentorMessages>;
type MessageForm = MentorMessages["messageForm"];

const select = vi.fn<MentorMessages["select"]>();
const openProgramThread = vi.fn<MentorMessages["openProgramThread"]>();
const sendMessage = vi
  .fn<MessageForm["sendMessage"]>()
  .mockResolvedValue(undefined);
const setMessage = vi.fn<MessageForm["setMessage"]>();
const shareFile = vi.fn<MentorMessages["fileUpload"]["mutate"]>();
const openPlanning = vi.fn();
const backToList = vi.fn<MentorMessages["backToList"]>();

function meeting(): MeetingItem {
  return {
    id: "meeting-1",
    organizationId: "org-r1",
    scheduledAt: "2026-09-14T11:00:00.000Z",
    durationMinutes: 45,
    status: MeetingStatus.Scheduled,
  };
}

function openChat(overrides: Partial<MentorshipRequest> = {}) {
  return chatThread(
    UserRole.Mentor,
    conversation("r1", "Döngü", "Gülse Buran", overrides),
  );
}

/** Two chats, the first one open, with an empty composer. */
function mockMessages(
  overrides: Partial<MentorMessages> = {},
  open: MentorshipThread = openChat(),
) {
  const value: MentorMessages = {
    active: open,
    activeMeeting: meeting(),
    awaitingRequest: null,
    detailRequest: open.newest,
    canPlan: false,
    canWrite: true,
    entries: chatEntries(open, UserRole.Mentor),
    meetingLabel: "Sonraki görüşme 14 Eyl · 14:00",
    planningRequest: null,
    openPlanning,
    closePlanning: vi.fn(),
    threads: [
      open,
      chatThread(
        UserRole.Mentor,
        conversation("r2", "Atlas AI", "Emir Kaplan"),
      ),
    ],
    error: null,
    fileUpload: idleMutation({ mutate: shareFile }),
    isLoading: false,
    messageForm: {
      message: "",
      setMessage,
      sendMessage,
      isSending: false,
      error: null,
    },
    programThreads: programThreadsStub(),
    announcements: myAnnouncementsStub(),
    openProgramThread,
    panelOpen: false,
    backToList,
    openAnnouncements: vi.fn<MentorMessages["openAnnouncements"]>(),
    select,
    viewerUserId: VIEWER,
    ...overrides,
  };
  vi.mocked(useMentorMessages).mockReturnValue(value);
  return value;
}

function list() {
  return screen.getByRole("complementary");
}

function thread() {
  return screen.getByRole("log", { name: "Mesaj geçmişi" });
}

/** The open conversation's panel: the section that holds the thread. */
function chatPanel() {
  const panel = thread().closest("section");
  if (!panel) throw new Error("the thread is not inside a panel");
  return panel;
}

const PHONE_HIDDEN = "max-lg:hidden";

describe("MentorMessagesPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reads in English", () => {
    mockMessages({ meetingLabel: "Next meeting Sep 14 · 02:00 PM" });
    render(
      <InLocale locale="en">
        <MentorMessagesPage />
      </InLocale>,
    );

    expect(
      screen.getByRole("heading", { name: "Messages" }),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("Search mentees or startups"),
    ).toBeInTheDocument();
    expect(screen.getByText("Mentorship · Döngü")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Share a file" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("lists each person with their startup under the name", () => {
    mockMessages();
    render(<MentorMessagesPage />);

    const row = within(list()).getByRole("button", { name: /Gülse Buran/ });
    expect(within(row).getByText("Döngü")).toBeInTheDocument();
    expect(within(list()).getByText("Atlas AI")).toBeInTheDocument();
  });

  it("lists a person once with every request in one chat, and their teammate apart", () => {
    const design = conversation("r1", "Döngü", "Gülse Buran");
    const funding = conversation("r2", "Döngü", "Gülse Buran", {
      requesterId: design.requesterId,
      supportArea: "Yatırım",
      createdAt: "2026-09-09T09:00:00.000Z",
      messages: [
        chatMessage("late", "2026-09-10T09:00:00.000Z", {
          authorId: design.requesterId,
        }),
      ],
    });
    const mate = conversation("r3", "Döngü", "Emir Kaplan");
    const threads = mentorshipThreads(
      [design, funding, mate],
      UserRole.Mentor,
      VIEWER,
    );
    mockMessages({ threads }, threads[0]);
    render(<MentorMessagesPage />);

    const rows = within(list()).getAllByRole("button", { name: /Döngü/ });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAttribute("aria-current", "true");
    expect(rows[0]).toHaveTextContent(/Gülse Buran.*Mesaj late/);
    expect(
      within(list()).getByRole("img", { name: "2 okunmamış mesaj" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(
      within(thread()).getByText("Yeni talep: Yatırım · 9 Eyl"),
    ).toBeInTheDocument();
    expect(within(thread()).getByText("Mesaj late")).toBeInTheDocument();
    expect(
      within(thread()).getByText("Yeni prototipi yükledim."),
    ).toBeInTheDocument();
  });

  it("names a person without a startup once", () => {
    mockMessages({ threads: [openChat({ organizationName: null })] });
    render(<MentorMessagesPage />);

    expect(within(list()).getAllByText("Gülse Buran")).toHaveLength(1);
    expect(within(list()).queryByText("Döngü")).not.toBeInTheDocument();
  });

  it("only reads a chat with someone the mentor refused", () => {
    mockMessages({ canWrite: false });
    render(<MentorMessagesPage />);

    expect(
      screen.getByText(
        "Bu kişi yeni bir talep gönderince tekrar yazabilirsin.",
      ),
    ).toBeInTheDocument();
    for (const name of ["Gönder", "Dosya paylaş", "Görüşme planla"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it("offers Görüşme planla when a meeting can be planned, and opens its popup", async () => {
    const user = userEvent.setup();
    mockMessages({ canPlan: true });
    const { rerender } = render(<MentorMessagesPage />);

    await user.click(screen.getByRole("button", { name: "Görüşme planla" }));
    expect(openPlanning).toHaveBeenCalledTimes(1);

    mockMessages({ planningRequest: conversation("r1", "Döngü", "Gülse") });
    rerender(<MentorMessagesPage />);
    expect(screen.getByText("plan for r1")).toBeInTheDocument();
  });

  it("shows the mentor which request their question was about, without an answer button", () => {
    mockMessages(
      {},
      openChat({
        supportArea: "Yatırım",
        status: MentorshipRequestStatus.MoreInfoRequested,
        messages: [
          chatMessage("q", "2026-09-10T09:00:00.000Z", {
            authorId: VIEWER,
            messageType: MentorshipRequestMessageType.MentorQuestion,
          }),
        ],
      }),
    );
    render(<MentorMessagesPage />);

    expect(
      within(thread()).getByText("Yatırım talebi için soru"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Yanıtla/ }),
    ).not.toBeInTheDocument();
  });

  it("previews the latest message in each conversation", () => {
    mockMessages();
    render(<MentorMessagesPage />);

    expect(
      within(list()).getAllByText("Baktım, yarın konuşalım.").length,
    ).toBeGreaterThan(0);
  });

  it("explains when there are no open conversations yet", () => {
    mockMessages({
      threads: [],
      active: null,
    });
    render(<MentorMessagesPage />);

    expect(
      screen.getByText(
        "Bir mentorluk talebi geldiğinde konuşmalar burada görünür.",
      ),
    ).toBeInTheDocument();
  });

  it("reports a load failure", () => {
    mockMessages({ error: new Error("Konuşmalar yüklenemedi.") });
    render(<MentorMessagesPage />);

    expect(screen.getByText("Konuşmalar yüklenemedi.")).toBeInTheDocument();
  });

  it("filters conversations by participant or startup", async () => {
    const user = userEvent.setup();
    mockMessages();
    render(<MentorMessagesPage />);

    await user.type(
      screen.getByPlaceholderText("Mentee veya startup ara"),
      "Atlas",
    );

    expect(within(list()).getByText("Atlas AI")).toBeInTheDocument();
    expect(within(list()).queryByText("Döngü")).not.toBeInTheDocument();
  });

  it("opens a mentee's profile from the thread's picture, and not one the mentor may not open", () => {
    mockMessages();
    const { rerender } = render(<MentorMessagesPage />);

    const picture = () => screen.queryByRole("link", { name: /profilini aç$/ });
    expect(picture()).toHaveAccessibleName("Gülse Buran profilini aç");
    expect(picture()).toHaveAttribute("href", "/people/mentee-r1");

    mockMessages(
      {},
      chatThread(
        UserRole.Mentor,
        conversation("r2", "Atlas AI", "Emir Kaplan"),
      ),
    );
    rerender(<MentorMessagesPage />);
    expect(picture()).not.toBeInTheDocument();
  });

  it("says when the search matches nothing", async () => {
    const user = userEvent.setup();
    mockMessages();
    render(<MentorMessagesPage />);

    await user.type(
      screen.getByPlaceholderText("Mentee veya startup ara"),
      "eşleşmeyen",
    );

    expect(
      screen.getByText("Aramanla eşleşen konuşma yok."),
    ).toBeInTheDocument();
  });

  it("switches the open thread when another conversation is picked", async () => {
    const user = userEvent.setup();
    mockMessages();
    render(<MentorMessagesPage />);

    await user.click(
      within(list()).getByRole("button", { name: /Emir Kaplan/ }),
    );

    expect(select).toHaveBeenCalledWith("mentee-r2");
  });

  it("renders the thread and marks the mentor's own messages", () => {
    mockMessages();
    render(<MentorMessagesPage />);

    expect(screen.getByText("Yeni prototipi yükledim.")).toBeInTheDocument();
    const own = screen.getAllByText("Baktım, yarın konuşalım.");
    expect(own.length).toBeGreaterThan(0);
  });

  it("shows the linked mentorship and its next meeting", () => {
    mockMessages();
    render(<MentorMessagesPage />);

    expect(screen.getByText(/İlgili mentorluk · Döngü/)).toBeInTheDocument();
    expect(
      screen.getByText("Sonraki görüşme 14 Eyl · 14:00"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Mentorluk detayına git →" }),
    ).toHaveAttribute("href", "/mentorships/requests/r1");
  });

  it("points to proposing a time while the request still waits for the mentor", () => {
    mockMessages({
      awaitingRequest: conversation("r1", "Döngü", "Gülse Buran"),
    });
    const { unmount } = render(<MentorMessagesPage />);

    expect(
      screen.getByRole("link", { name: "Kendi saatimi öner" }),
    ).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/mentorships\/requests\/r1\?/),
    );
    unmount();

    mockMessages();
    render(<MentorMessagesPage />);
    expect(
      screen.queryByRole("link", { name: "Kendi saatimi öner" }),
    ).not.toBeInTheDocument();
  });

  it("notes when the mentorship has no meeting planned", () => {
    mockMessages({ activeMeeting: null, meetingLabel: null });
    render(<MentorMessagesPage />);

    expect(screen.getByText("Planlanmış görüşme yok")).toBeInTheDocument();
  });

  it("sends a message from the composer", async () => {
    const user = userEvent.setup();
    mockMessages({
      messageForm: {
        message: "Yarın 11:00 uygun.",
        setMessage,
        sendMessage,
        isSending: false,
        error: null,
      },
    });
    render(<MentorMessagesPage />);

    await user.click(screen.getByRole("button", { name: "Gönder" }));

    expect(sendMessage).toHaveBeenCalled();
  });

  it("keeps Gönder disabled while the message is empty", () => {
    mockMessages();
    render(<MentorMessagesPage />);

    expect(screen.getByRole("button", { name: "Gönder" })).toBeDisabled();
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
      openChat({
        messages: [
          file("m1", VIEWER, "benim.pdf"),
          file("m2", "mentee-r1", "onun.xlsx"),
        ],
      }),
    );
    render(<MentorMessagesPage />);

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
      openChat({
        messages: [
          chatMessage("m1", "2026-11-14T09:00:00Z", {
            body: "Dosya paylaşıldı: eski.pdf",
          }),
        ],
      }),
    );
    render(<MentorMessagesPage />);

    expect(
      within(thread()).getByText("Dosya paylaşıldı: eski.pdf"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /dosyasını aç/ }),
    ).not.toBeInTheDocument();
  });

  it("shares a file into the active conversation", async () => {
    const user = userEvent.setup();
    mockMessages();
    render(<MentorMessagesPage />);

    const file = new File(["x"], "onboarding-v4.pdf", {
      type: "application/pdf",
    });
    await user.upload(screen.getByLabelText("Dosya seç"), file);

    expect(shareFile).toHaveBeenCalledWith(file);
  });

  it("lists coordinator threads and opens one in place of the mentorship", () => {
    const thread = coordinatorConversation();
    mockMessages({
      programThreads: programThreadsStub({
        threads: [thread],
        openId: thread.id,
        active: thread,
        messages: [coordinatorMessage({ body: "Program duyurusu" })],
      }),
    });
    render(<MentorMessagesPage />);

    expect(
      within(list()).getByRole("button", { name: /METU Stars 2026/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Program duyurusu")).toBeInTheDocument();
    expect(
      screen.queryByText("Yeni prototipi yükledim."),
    ).not.toBeInTheDocument();
  });

  it("scrolls the thread inside its panel and keeps the composer below it, in view", () => {
    mockMessages();
    render(<MentorMessagesPage />);

    expect(thread()).toHaveClass("min-h-0", "flex-1", "overflow-y-auto");
    expect(chatPanel()).toHaveClass("min-h-0", "overflow-hidden");
    expect(
      within(thread()).getByText("Yeni prototipi yükledim."),
    ).toBeInTheDocument();
    expect(
      within(thread()).queryByRole("button", { name: "Gönder" }),
    ).not.toBeInTheDocument();
    expect(
      within(chatPanel()).getByRole("button", { name: "Gönder" }),
    ).toBeInTheDocument();
    expect(list().closest('[class*="100dvh"]')).toHaveClass(
      "h-[calc(100dvh-106px)]",
    );
  });

  it("gives the conversation list its own scroll", () => {
    mockMessages();
    render(<MentorMessagesPage />);

    const rows = within(list()).getByRole("button", { name: /Emir Kaplan/ });
    expect(rows.closest(".overflow-y-auto")).not.toBeNull();
    expect(list()).toHaveClass("min-h-0", "overflow-hidden");
  });

  it("opens the thread on its newest message, and follows a new one", () => {
    const scrolledTo: number[] = [];
    const scrollTop = Object.getOwnPropertyDescriptor(
      Element.prototype,
      "scrollTop",
    );
    const scrollHeight = Object.getOwnPropertyDescriptor(
      Element.prototype,
      "scrollHeight",
    );
    Object.defineProperty(Element.prototype, "scrollHeight", {
      configurable: true,
      get: () => 900,
    });
    Object.defineProperty(Element.prototype, "scrollTop", {
      configurable: true,
      get: () => 0,
      set: (value: number) => scrolledTo.push(value),
    });
    try {
      mockMessages();
      const { rerender } = render(<MentorMessagesPage />);
      expect(scrolledTo).toEqual([900]);

      rerender(<MentorMessagesPage />);
      expect(scrolledTo).toEqual([900]);

      mockMessages(
        {},
        openChat({
          messages: [
            ...openChat().messages,
            chatMessage("r1-m3", "2026-09-08T10:10:00.000Z"),
          ],
        }),
      );
      rerender(<MentorMessagesPage />);
      expect(scrolledTo).toEqual([900, 900]);
    } finally {
      if (scrollTop)
        Object.defineProperty(Element.prototype, "scrollTop", scrollTop);
      if (scrollHeight)
        Object.defineProperty(Element.prototype, "scrollHeight", scrollHeight);
    }
  });

  it("opens on the newest message when a phone shows the thread that was open behind the list", () => {
    const scrolledTo: number[] = [];
    const scrollTop = Object.getOwnPropertyDescriptor(
      Element.prototype,
      "scrollTop",
    );
    Object.defineProperty(Element.prototype, "scrollTop", {
      configurable: true,
      get: () => 0,
      set: (value: number) => scrolledTo.push(value),
    });
    try {
      mockMessages({ panelOpen: false });
      const { rerender } = render(<MentorMessagesPage />);
      expect(scrolledTo).toHaveLength(1);

      mockMessages({ panelOpen: true });
      rerender(<MentorMessagesPage />);
      expect(scrolledTo).toHaveLength(2);
    } finally {
      if (scrollTop)
        Object.defineProperty(Element.prototype, "scrollTop", scrollTop);
    }
  });

  it("lets a phone go back to the list when a link opened no conversation", async () => {
    const user = userEvent.setup();
    mockMessages({ panelOpen: true, active: null });
    render(<MentorMessagesPage />);

    await user.click(screen.getByRole("button", { name: "Konuşmalara dön" }));

    expect(backToList).toHaveBeenCalledTimes(1);
  });

  it("on a phone, shows the list until a conversation is opened", () => {
    mockMessages({ panelOpen: false });
    render(<MentorMessagesPage />);

    expect(list()).not.toHaveClass(PHONE_HIDDEN);
    expect(chatPanel()).toHaveClass(PHONE_HIDDEN);
  });

  it("on a phone, shows only the open thread, with a way back to the list", async () => {
    const user = userEvent.setup();
    mockMessages({ panelOpen: true });
    render(<MentorMessagesPage />);

    expect(list()).toHaveClass(PHONE_HIDDEN);
    expect(chatPanel()).not.toHaveClass(PHONE_HIDDEN);

    await user.click(
      within(chatPanel()).getByRole("button", { name: "Konuşmalara dön" }),
    );
    expect(backToList).toHaveBeenCalledTimes(1);
  });

  it("goes back to the list from a coordinator thread on a phone", async () => {
    const user = userEvent.setup();
    const coordinatorThread = coordinatorConversation();
    mockMessages({
      panelOpen: true,
      programThreads: programThreadsStub({
        threads: [coordinatorThread],
        openId: coordinatorThread.id,
        active: coordinatorThread,
        messages: [coordinatorMessage({ body: "Program duyurusu" })],
      }),
    });
    render(<MentorMessagesPage />);

    await user.click(screen.getByRole("button", { name: "Konuşmalara dön" }));

    expect(backToList).toHaveBeenCalledTimes(1);
    expect(list()).toHaveClass(PHONE_HIDDEN);
  });

  it("prompts for a conversation when none is open", () => {
    mockMessages({ active: null });
    render(<MentorMessagesPage />);

    expect(
      screen.getByRole("heading", { name: "Bir konuşma seç" }),
    ).toBeInTheDocument();
  });
});
