import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MobileChatView } from "@/components/mobile/mobile-chat-view";
import type { useMobileChat } from "@/hooks/use-mobile-chat";
import {
  MobileChatItemKind,
  MobileConversationKind,
} from "@/interfaces/mobile";
import { ChatEntryKind, ChatEvent } from "@/lib/mentorship-messages";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";
import { InLocale } from "@test/test-utils";

type Chat = ReturnType<typeof useMobileChat>;

const submit = vi.fn();
const setDraft = vi.fn();
const attach = vi.fn();
const openPlanning = vi.fn();
const startAnswer = vi.fn<Chat["answer"]["start"]>();
const cancelAnswer = vi.fn();
let chat: Chat;

const openDocument = vi.fn<(documentId: string) => Promise<void>>();
vi.mock("@/hooks/use-startup-documents", () => ({
  useOpenDocument: () => openDocument,
}));
vi.mock("@/components/mentors/plan-with-mentor-dialog", () => ({
  PlanWithMentorDialog: ({ mentorId }: { mentorId: string }) => (
    <p>plan with {mentorId}</p>
  ),
}));
vi.mock("@/components/mentor-dashboard/plan-with-mentee-dialog", () => ({
  PlanWithMenteeDialog: ({ request }: { request: { id: string } }) => (
    <p>plan for {request.id}</p>
  ),
}));
vi.mock("@/hooks/use-mobile-chat", () => ({
  MAX_CHAT_MESSAGE_LENGTH: 4000,
  useMobileChat: () => chat,
}));

function chatState(overrides: Partial<Chat> = {}): Chat {
  return {
    backHref: "/m/messages",
    canAttach: true,
    canSend: true,
    closedNote: "Bu konuşma kapandı; yeni mesaj gönderilemez.",
    attach,
    draft: "Merhaba",
    header: {
      name: "Nihan Öztürk",
      initials: "NÖ",
      subtitle: "Mentor · Ürün stratejisi",
      isStartup: false,
    },
    answer: {
      question: null,
      start: startAnswer,
      cancel: cancelAnswer,
      finish: vi.fn(),
    },
    canAnswer: true,
    canPlan: false,
    openPlanning,
    closePlanning: vi.fn(),
    planWithMentee: null,
    planWithMentor: null,
    isError: false,
    isLoading: false,
    isSending: false,
    isUploading: false,
    items: [
      { kind: MobileChatItemKind.Day, id: "day-1", label: "Bugün" },
      {
        kind: MobileChatItemKind.Message,
        id: "m1",
        mine: true,
        body: "Dosya paylaşıldı: akis.pdf",
        fileName: "akis.pdf",
        documentId: "document-1",
        time: "09:12",
        read: true,
        question: null,
      },
      {
        kind: MobileChatItemKind.Message,
        id: "m2",
        mine: false,
        body: "İnceledim, iki önerim var.",
        fileName: null,
        documentId: null,
        time: "09:40",
        read: false,
        question: null,
      },
    ],
    notFound: false,
    retry: vi.fn(),
    sendError: false,
    setDraft,
    strip: {
      label: "Sıradaki görüşme: Yarın 14:00",
      href: "/m/calendar?meeting=m",
    },
    submit,
    ...overrides,
  };
}

function renderChat() {
  return render(
    <MobileChatView kind={MobileConversationKind.Mentorship} id="r1" />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  chat = chatState();
});

describe("MobileChatView", () => {
  it("shows who the thread is with, the next meeting and a way back", () => {
    renderChat();

    expect(
      screen.getByRole("heading", { name: "Nihan Öztürk" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Mentor · Ürün stratejisi")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mesajlara dön" })).toHaveAttribute(
      "href",
      "/m/messages",
    );
    expect(screen.getByRole("link", { name: "Detay" })).toHaveAttribute(
      "href",
      "/m/calendar?meeting=m",
    );
  });

  it("renders the day, a shared file with a read tick and the other side's message", () => {
    renderChat();

    const list = screen.getByRole("list", { name: "Mesajlar" });
    expect(within(list).getByText("Bugün")).toBeInTheDocument();
    expect(within(list).getByText("akis.pdf")).toBeInTheDocument();
    expect(within(list).getAllByAltText("Okundu")).toHaveLength(1);
    expect(
      within(list).getByText("İnceledim, iki önerim var."),
    ).toBeInTheDocument();
  });

  it("opens a shared file, by keyboard too", async () => {
    renderChat();
    const file = screen.getByRole("button", {
      name: "akis.pdf dosyasını aç veya indir",
    });

    await userEvent.click(file);
    file.focus();
    await userEvent.keyboard("{Enter}");

    expect(openDocument.mock.calls).toEqual([["document-1"], ["document-1"]]);
  });

  it("names a file that is gone without offering to open it", () => {
    chat = chatState({
      items: [
        {
          kind: MobileChatItemKind.Message,
          id: "m1",
          mine: false,
          body: "Dosya paylaşıldı: akis.pdf",
          fileName: "akis.pdf",
          documentId: null,
          time: "09:12",
          read: false,
          question: null,
        },
      ],
    });
    renderChat();

    expect(screen.getByText("akis.pdf")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /akis\.pdf/ }),
    ).not.toBeInTheDocument();
  });

  it("sends the draft from the composer", async () => {
    renderChat();

    await userEvent.click(screen.getByRole("button", { name: "Gönder" }));

    expect(submit).toHaveBeenCalled();
  });

  it("keeps Gönder disabled for an empty draft", () => {
    chat = chatState({ draft: "   " });
    renderChat();

    expect(screen.getByRole("button", { name: "Gönder" })).toBeDisabled();
  });

  it("uploads a picked file", async () => {
    renderChat();
    const file = new File(["x"], "plan.pdf", { type: "application/pdf" });

    await userEvent.upload(
      screen.getByRole("button", { name: "Dosya ekle" })
        .nextElementSibling as HTMLInputElement,
      file,
    );

    expect(attach).toHaveBeenCalledWith(file);
  });

  it("has no attach button in a program thread", () => {
    chat = chatState({ canAttach: false });
    renderChat();

    expect(
      screen.queryByRole("button", { name: "Dosya ekle" }),
    ).not.toBeInTheDocument();
  });

  it("labels the header, the strip and the composer in English", () => {
    render(
      <InLocale locale="en">
        <MobileChatView kind={MobileConversationKind.Mentorship} id="r1" />
      </InLocale>,
    );

    expect(
      screen.getByRole("link", { name: "Back to messages" }),
    ).toHaveAttribute("href", "/m/messages");
    expect(screen.getByRole("link", { name: "Details" })).toBeVisible();
    expect(screen.getByPlaceholderText("Write a message…")).toBeVisible();
    expect(screen.getByRole("button", { name: "Attach file" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
    expect(screen.getByText("Shared file")).toBeInTheDocument();
  });

  it("explains a closed conversation instead of the composer", () => {
    chat = chatState({ canSend: false });
    renderChat();

    expect(
      screen.getByText("Bu konuşma kapandı; yeni mesaj gönderilemez."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Gönder" })).toBeNull();
  });

  it("shows no closed note while the thread has no note to show", () => {
    chat = chatState({ canSend: false, closedNote: null });
    renderChat();

    expect(screen.queryByText(/kapandı/)).toBeNull();
  });

  it("tells what happened to a request between the messages", () => {
    chat = chatState({
      items: [
        {
          kind: MobileChatItemKind.Event,
          id: "r1:accepted",
          entry: {
            kind: ChatEntryKind.Event,
            id: "r1:accepted",
            at: "2026-11-26T09:00:00Z",
            event: ChatEvent.Accepted,
            topic: "Yatırım",
          },
        },
      ],
    });
    renderChat();

    expect(screen.getByRole("listitem")).toHaveTextContent(
      "Talep kabul edildi · 26 Kas",
    );
  });

  it("answers a mentor's question from its button, which a mentor does not get", async () => {
    const question = { requestId: "r1", topic: "Yatırım", isOpen: true };
    const items: Chat["items"] = [
      {
        kind: MobileChatItemKind.Message,
        id: "q",
        mine: false,
        body: "Kaç kullanıcınız var?",
        fileName: null,
        documentId: null,
        time: "09:12",
        read: false,
        question,
      },
    ];
    chat = chatState({ items });
    const { unmount } = renderChat();
    await userEvent.click(
      screen.getByRole("button", { name: "Yanıtla: Yatırım talebi için soru" }),
    );
    expect(startAnswer).toHaveBeenCalledWith("r1");
    expect(screen.getByRole("textbox", { name: "Mesaj" })).toHaveFocus();
    unmount();

    chat = chatState({
      items,
      canAnswer: false,
      answer: {
        question,
        start: startAnswer,
        cancel: cancelAnswer,
        finish: vi.fn(),
      },
    });
    renderChat();
    expect(screen.getByText("Yatırım talebi için soru")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Yanıtla/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(cancelAnswer).toHaveBeenCalledTimes(1);
  });

  it("opens at the end of the page, so the message box does not cover the newest message", () => {
    const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
    try {
      renderChat();

      expect(scrolled.mock.contexts.at(-1)).toContainElement(
        screen.getByRole("textbox", { name: "Mesaj" }),
      );
    } finally {
      scrolled.mockRestore();
    }
  });

  it("plans a meeting from the header, with the popup of the viewer's role", async () => {
    chat = chatState({ canPlan: true });
    const { unmount } = renderChat();
    await userEvent.click(
      screen.getByRole("button", { name: "Görüşme planla" }),
    );
    expect(openPlanning).toHaveBeenCalledTimes(1);
    unmount();

    chat = chatState({
      planWithMentor: { mentorId: "mentor-1", previous: null },
    });
    const mentee = renderChat();
    expect(screen.queryByRole("button", { name: "Görüşme planla" })).toBeNull();
    expect(screen.getByText("plan with mentor-1")).toBeInTheDocument();
    mentee.unmount();

    chat = chatState({ planWithMentee: menteeRequestFixture({ id: "r1" }) });
    renderChat();
    expect(screen.getByText("plan for r1")).toBeInTheDocument();
  });

  it("says when the thread cannot be found", () => {
    chat = chatState({ header: null, items: [], notFound: true });
    renderChat();

    expect(screen.getByText("Konuşma bulunamadı.")).toBeInTheDocument();
  });

  it("heads a mentor's startup thread with a square startup avatar", () => {
    chat = chatState({
      header: {
        name: "Atlas AI",
        initials: "AA",
        subtitle: "METU Stars 2026 · Gamze Kozak",
        isStartup: true,
      },
    });
    renderChat();

    expect(screen.getByText("AA")).toHaveClass("rounded-[13px]");
    expect(screen.getByText("METU Stars 2026 · Gamze Kozak")).toHaveClass(
      "text-[#e0522a]",
    );
  });

  it("reports a failed send", () => {
    chat = chatState({ sendError: true });
    renderChat();

    expect(screen.getByRole("alert")).toHaveTextContent("Mesaj gönderilemedi.");
  });
});
