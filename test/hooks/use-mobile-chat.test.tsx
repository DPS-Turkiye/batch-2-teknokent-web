import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useMobileChat } from "@/hooks/use-mobile-chat";
import { CoordinatorConversationCounterpart } from "@/interfaces/coordinator-conversation";
import type { MeetingItem } from "@/interfaces/meeting";
import {
  MentorshipRequestMessageType,
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import {
  MobileChatItemKind,
  MobileConversationKind,
} from "@/interfaces/mobile";
import { UserRole } from "@/interfaces/session";
import {
  getCoordinatorConversations,
  getCoordinatorMessages,
  sendCoordinatorMessage,
} from "@/lib/client/coordinator-conversations";
import {
  getMentorRequests,
  markMentorRequestRead,
  postMentorMessage,
  replyToMentorRequest,
} from "@/lib/client/mentor-requests";
import { getMyAnnouncements } from "@/lib/client/program-announcements";
import { getPrograms } from "@/lib/client/programs";
import { chatMessage } from "@test/fixtures/chat-threads";
import {
  menteeMeetingFixture,
  menteeRequestFixture,
} from "@test/fixtures/mentee-home";
import { program } from "@test/fixtures/program";
import { programAnnouncement } from "@test/fixtures/program-announcements";
import { createTestQueryClient, InLocale } from "@test/test-utils";

let role = UserRole.Mentee;
let meetings: MeetingItem[] | undefined;

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ session: { userId: "mentee-1", role } }),
}));
vi.mock("@/hooks/use-meetings", () => ({
  useMeetings: () => ({ data: meetings }),
}));
vi.mock("@/lib/client/documents", () => ({ uploadDocument: vi.fn() }));
vi.mock("@/lib/client/mentor-requests", () => ({
  getMentorRequests: vi.fn(),
  markMentorRequestRead: vi.fn(),
  postMentorMessage: vi.fn(),
  replyToMentorRequest: vi.fn(),
}));
vi.mock("@/lib/client/programs", () => ({ getPrograms: vi.fn() }));
vi.mock("@/lib/client/program-announcements", () => ({
  getMyAnnouncements: vi.fn(),
}));
vi.mock("@/lib/client/coordinator-conversations", () => ({
  getCoordinatorConversations: vi.fn(),
  getCoordinatorMessages: vi.fn(),
  sendCoordinatorMessage: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

function englishWrapper({ children }: { children: ReactNode }) {
  return (
    <InLocale locale="en">
      <QueryClientProvider client={createTestQueryClient()}>
        {children}
      </QueryClientProvider>
    </InLocale>
  );
}

function request(overrides: Partial<MentorshipRequest> = {}) {
  return menteeRequestFixture({
    id: "r1",
    status: MentorshipRequestStatus.Accepted,
    messages: [
      {
        id: "m1",
        authorId: "mentor-1",
        authorName: "Barış Öztürk",
        messageType: MentorshipRequestMessageType.MentorMessage,
        body: "Merhaba",
        createdAt: "2026-09-24T10:00:00Z",
      },
    ],
    ...overrides,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  role = UserRole.Mentee;
  meetings = [];
  vi.mocked(getMentorRequests).mockResolvedValue([request()]);
  vi.mocked(markMentorRequestRead).mockResolvedValue(
    request({ menteeReadAt: "2026-09-24T11:00:00Z" }),
  );
});

describe("useMobileChat for a mentorship thread", () => {
  it("marks the thread read when the mentor wrote since the team last looked", async () => {
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Mentorship, "r1"),
      { wrapper },
    );

    await waitFor(() =>
      expect(markMentorRequestRead).toHaveBeenCalledWith("r1"),
    );
    await waitFor(() =>
      expect(result.current.header?.name).toBe("Barış Öztürk"),
    );
    expect(markMentorRequestRead).toHaveBeenCalledTimes(1);
    expect(result.current.canAttach).toBe(true);
  });

  it("leaves an already read thread alone", async () => {
    vi.mocked(getMentorRequests).mockResolvedValue([
      request({ menteeReadAt: "2026-09-24T11:00:00Z" }),
    ]);
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Mentorship, "r1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(markMentorRequestRead).not.toHaveBeenCalled();
  });

  it("sends a mentee's message as a reply and clears the draft", async () => {
    vi.mocked(replyToMentorRequest).mockResolvedValue(request());
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Mentorship, "r1"),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.setDraft("  Teşekkürler  "));
    act(() => result.current.submit());

    await waitFor(() =>
      expect(replyToMentorRequest).toHaveBeenCalledWith({
        id: "r1",
        message: "Teşekkürler",
        answersQuestion: false,
      }),
    );
    await waitFor(() => expect(result.current.draft).toBe(""));
    expect(postMentorMessage).not.toHaveBeenCalled();
  });

  it("heads a mentor's chat with the person, their startup and its program", async () => {
    role = UserRole.Mentor;
    vi.mocked(getMentorRequests).mockResolvedValue([
      request({
        organizationId: "org-1",
        organizationName: "Atlas AI",
        requesterName: "Gamze Kozak",
      }),
    ]);
    vi.mocked(getPrograms).mockResolvedValue([
      program({
        name: "METU Stars 2026",
        startups: [{ id: "org-1", name: "Atlas AI" }],
      }),
    ]);
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Mentorship, "r1"),
      { wrapper },
    );

    await waitFor(() =>
      expect(result.current.header?.subtitle).toBe(
        "Atlas AI · METU Stars 2026",
      ),
    );
    expect(result.current.header).toMatchObject({
      name: "Gamze Kozak",
      isStartup: true,
    });
  });

  it("does not load programs for a mentee's thread", async () => {
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Mentorship, "r1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.header).not.toBeNull());
    expect(result.current.header?.isStartup).toBe(false);
    expect(getPrograms).not.toHaveBeenCalled();
  });

  it("sends a mentor's message as a mentor message", async () => {
    role = UserRole.Mentor;
    vi.mocked(postMentorMessage).mockResolvedValue(request());
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Mentorship, "r1"),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.setDraft("Görüşelim"));
    act(() => result.current.submit());

    await waitFor(() =>
      expect(postMentorMessage).toHaveBeenCalledWith({
        id: "r1",
        message: "Görüşelim",
      }),
    );
  });

  it("shows the next meeting of this mentorship above the messages", async () => {
    meetings = [
      menteeMeetingFixture({
        id: "next",
        mentorshipRequestId: "r1",
        scheduledAt: new Date(2030, 0, 10, 14, 0).toISOString(),
      }),
    ];
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Mentorship, "r1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.strip).not.toBeNull());
    expect(result.current.strip?.href).toBe("/m/calendar?meeting=next");
  });

  it("stops sending on a closed request", async () => {
    vi.mocked(getMentorRequests).mockResolvedValue([
      request({
        status: MentorshipRequestStatus.Declined,
        menteeReadAt: "2026-09-24T11:00:00Z",
      }),
    ]);
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Mentorship, "r1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.canSend).toBe(false);
    expect(result.current.closedNote).toBe(
      "Yeni bir talep gönderince tekrar yazabilirsin.",
    );
    // They can still ask for a meeting, which opens the chat again.
    expect(result.current.canPlan).toBe(true);
  });

  it("does not call the thread closed while it is still loading", () => {
    vi.mocked(getMentorRequests).mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Mentorship, "r1"),
      { wrapper },
    );

    expect(result.current.isLoading).toBe(true);
    expect(result.current.canSend).toBe(false);
    expect(result.current.closedNote).toBeNull();
  });
});

describe("useMobileChat over several requests", () => {
  const asked = request({
    id: "asked",
    status: MentorshipRequestStatus.MoreInfoRequested,
    createdAt: "2026-09-01T09:00:00Z",
    messages: [
      chatMessage("q", "2026-09-02T09:00:00Z", {
        messageType: MentorshipRequestMessageType.MentorQuestion,
      }),
    ],
  });
  const newest = request({ createdAt: "2026-09-10T09:00:00Z" });

  async function openChat(id: string) {
    const view = renderHook(
      () => useMobileChat(MobileConversationKind.Mentorship, id),
      { wrapper },
    );
    await waitFor(() => expect(view.result.current.isLoading).toBe(false));
    return view.result;
  }

  beforeEach(() => {
    vi.mocked(getMentorRequests).mockResolvedValue([newest, asked]);
    vi.mocked(replyToMentorRequest).mockImplementation(({ id }) =>
      Promise.resolve(id === "asked" ? asked : newest),
    );
  });

  it("shows both requests' messages whichever one the link names", async () => {
    const result = await openChat("asked");

    expect(
      result.current.items.flatMap((item) =>
        item.kind === MobileChatItemKind.Message ? [item.id] : [],
      ),
    ).toEqual(["q", "m1"]);
  });

  it("answers the question's request after Yanıtla, and sends anything else on the newest", async () => {
    const result = await openChat("r1");

    act(() => result.current.answer.start("asked"));
    act(() => result.current.setDraft("200 kullanıcı"));
    act(() => result.current.submit());
    await waitFor(() =>
      expect(replyToMentorRequest).toHaveBeenLastCalledWith({
        id: "asked",
        message: "200 kullanıcı",
        answersQuestion: true,
      }),
    );
    await waitFor(() => expect(result.current.answer.question).toBeNull());

    act(() => result.current.setDraft("Teşekkürler"));
    act(() => result.current.submit());
    await waitFor(() =>
      expect(replyToMentorRequest).toHaveBeenLastCalledWith({
        id: "r1",
        message: "Teşekkürler",
        answersQuestion: false,
      }),
    );
  });

  it("plans with the mentor while no meeting is ahead", async () => {
    const result = await openChat("r1");

    expect(result.current.canPlan).toBe(true);
    act(() => result.current.openPlanning());
    expect(result.current.planWithMentor).toEqual({
      mentorId: "mentor-1",
      previous: newest,
    });
    expect(result.current.planWithMentee).toBeNull();
  });

  it("plans with the mentee from the mentor's side", async () => {
    role = UserRole.Mentor;
    vi.mocked(getPrograms).mockResolvedValue([]);
    const result = await openChat("r1");

    act(() => result.current.openPlanning());
    expect(result.current.planWithMentee).toEqual(newest);
    expect(result.current.planWithMentor).toBeNull();
  });

  it("hides the planning button until the meetings are known", async () => {
    meetings = undefined;
    const result = await openChat("r1");

    expect(result.current.canPlan).toBe(false);
  });

  it("only reads a mentor's chat whose requests were all refused", async () => {
    role = UserRole.Mentor;
    vi.mocked(getPrograms).mockResolvedValue([]);
    vi.mocked(getMentorRequests).mockResolvedValue([
      request({ status: MentorshipRequestStatus.Declined }),
    ]);
    const result = await openChat("r1");

    expect(result.current.canSend).toBe(false);
    expect(result.current.canPlan).toBe(false);
    expect(result.current.closedNote).toBe(
      "Bu kişi yeni bir talep gönderince tekrar yazabilirsin.",
    );
  });

  it("does not let a mentor plan with someone who left the startup", async () => {
    role = UserRole.Mentor;
    vi.mocked(getPrograms).mockResolvedValue([]);
    vi.mocked(getMentorRequests).mockResolvedValue([
      request({ requesterOnTeam: false }),
    ]);
    const result = await openChat("r1");

    expect(result.current.canSend).toBe(true);
    expect(result.current.canPlan).toBe(false);
  });

  it("does not find the chat of a teammate's request", async () => {
    vi.mocked(getMentorRequests).mockResolvedValue([
      request({ requesterId: "mentee-2" }),
    ]);
    const result = await openChat("r1");

    expect(result.current.notFound).toBe(true);
    expect(result.current.items).toEqual([]);
    expect(result.current.canPlan).toBe(false);
  });
});

describe("useMobileChat for a program thread", () => {
  beforeEach(() => {
    vi.mocked(getCoordinatorConversations).mockResolvedValue([
      {
        id: "p1",
        programId: "program-1",
        programName: "METU Stars",
        counterpartType: CoordinatorConversationCounterpart.Team,
        counterpartId: "org-1",
        counterpartName: "Atlas AI",
        coordinatorId: "coordinator-1",
        coordinatorName: "Burcu Şen",
        lastMessagePreview: "Duyuru",
        lastMessageAt: "2026-09-23T10:00:00Z",
        unread: false,
        unreadCount: 0,
        otherSideReadAt: null,
      },
    ]);
    vi.mocked(getCoordinatorMessages).mockResolvedValue([]);
  });

  it("titles the thread with the program and its coordinator, without attachments", async () => {
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Program, "p1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.header).not.toBeNull());
    expect(result.current.header).toMatchObject({
      name: "METU Stars",
      subtitle: "Koordinatör · Burcu Şen",
    });
    expect(result.current.canAttach).toBe(false);
    expect(getMentorRequests).not.toHaveBeenCalled();
  });

  it("sends through the coordinator conversation", async () => {
    vi.mocked(sendCoordinatorMessage).mockResolvedValue({
      id: "m1",
      senderId: "mentee-1",
      senderName: "Gamze Kozak",
      mine: true,
      body: "Teşekkürler",
      createdAt: "2026-09-25T09:00:00Z",
    });
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Program, "p1"),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.setDraft("Teşekkürler"));
    act(() => result.current.submit());

    await waitFor(() =>
      expect(sendCoordinatorMessage).toHaveBeenCalledWith("p1", "Teşekkürler"),
    );
  });

  it("reports a thread the viewer cannot see", async () => {
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Program, "missing"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.notFound).toBe(true);
  });
});

describe("useMobileChat for a Duyurular thread", () => {
  it("shows the program's announcements oldest first and cannot send", async () => {
    vi.mocked(getMyAnnouncements).mockResolvedValue([
      programAnnouncement({
        id: "a2",
        body: "İkinci",
        createdAt: "2026-09-25T10:00:00Z",
      }),
      programAnnouncement({
        id: "a1",
        body: "Birinci",
        createdAt: "2026-09-24T10:00:00Z",
      }),
    ]);
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Announcement, "program-1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.header).not.toBeNull());
    expect(result.current.header?.name).toBe("METU Stars 2026 — Duyuru");
    expect(result.current.header?.subtitle).toBe(
      "Herkes · 42 takım · 28 mentor",
    );
    expect(
      result.current.items.flatMap((item) =>
        item.kind === MobileChatItemKind.Message ? [item.body] : [],
      ),
    ).toEqual(["Birinci", "İkinci"]);
    expect(result.current.canSend).toBe(false);
    expect(result.current.closedNote).toMatch(/yalnızca okunur/);
    expect(getCoordinatorConversations).not.toHaveBeenCalled();
  });

  it("names the thread, its audience and why it is read-only in English", async () => {
    vi.mocked(getMyAnnouncements).mockResolvedValue([programAnnouncement()]);
    const { result } = renderHook(
      () => useMobileChat(MobileConversationKind.Announcement, "program-1"),
      { wrapper: englishWrapper },
    );

    await waitFor(() => expect(result.current.header).not.toBeNull());
    expect(result.current.header?.name).toBe("METU Stars 2026 — Announcements");
    expect(result.current.header?.subtitle).toBe(
      "Everyone · 42 teams · 28 mentors",
    );
    expect(result.current.closedNote).toMatch(/Announcements are read-only/);
  });
});
