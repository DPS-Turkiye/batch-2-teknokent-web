import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MentorMentorshipsWorkspace } from "@/components/mentorships/mentor-mentorships-workspace";
import { useMeetings } from "@/hooks/use-meetings";
import { useMentorMeetingDuration } from "@/hooks/use-mentor-meeting-duration";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { updateMeeting } from "@/lib/client/meetings";
import { logMentorshipMeeting } from "@/lib/client/mentor-requests";
import { upcomingPreferenceDays } from "@/lib/mentor-availability-days";
import { MentorshipFormat } from "@/types/mentor-request";
import { successQuery } from "@test/mocks/query-results";
import { freezeDate, InLocale, renderWithQueryClient } from "@test/test-utils";

afterEach(() => {
  vi.useRealTimers();
});

const pagesByTab = vi.hoisted(() => ({
  active: [] as MentorshipRequest[],
  requests: [] as MentorshipRequest[],
  history: [] as MentorshipRequest[],
}));

const navigation = vi.hoisted(() => ({ search: "" }));

vi.mock(
  "@/hooks/use-recording-consent",
  () => import("@test/mocks/recording-consent"),
);
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

vi.mock("@/components/hoc/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/mentorships/document-request-checklist", () => ({
  DocumentRequestChecklist: () => <div>istenilen belgeler</div>,
  DOCUMENT_REQUESTS_QUERY_KEY: ["document-requests"],
}));

vi.mock("@/lib/client/mentor-requests", () => ({
  logMentorshipMeeting: vi.fn(),
  getMentorRequestsPage: vi.fn(
    async ({ tab }: { tab: keyof typeof pagesByTab }) => {
      const content = pagesByTab[tab];
      return {
        content,
        page: 0,
        size: 7,
        totalElements: content.length,
        totalPages: Math.max(1, Math.ceil(content.length / 7) || 1),
      };
    },
  ),
}));

vi.mock("@/lib/client/meetings", () => ({
  updateMeeting: vi.fn(),
}));

vi.mock("@/lib/client/mentorships", () => ({
  getRegularMentorships: vi.fn(async () => []),
  searchOrganizations: vi.fn(async () => []),
  startRegularMentorship: vi.fn(),
}));

const mutateAsync = vi.fn();

vi.mock("@/hooks/use-mentorship-requests", () => ({
  mentorshipRequestsQueryKey: (role: string) =>
    ["mentorship-requests", role] as const,
  useMentorRequestDecision: () => ({
    mutateAsync,
    isPending: false,
  }),
}));

vi.mock("@/hooks/use-mentor-meeting-duration", () => ({
  useMentorMeetingDuration: vi.fn(() => ({ minutes: 45, ready: true })),
}));

vi.mock("@/hooks/use-meetings", () => ({
  useMeetings: vi.fn(),
  MEETINGS_QUERY_KEY: ["meetings"],
}));

function request(
  overrides: Partial<MentorshipRequest> = {},
): MentorshipRequest {
  return {
    id: "req-1",
    requesterId: "requester-1",
    requesterName: "Gülse Buran",
    requestedForName: "Gülse Buran",
    organizationId: "org-1",
    organizationName: "Döngü",
    mentorId: "mentor-1",
    mentorName: "Leyla Aksoy",
    mentorshipFormat: MentorshipFormat.SingleMeeting,
    supportArea: "İş modeli ve strateji",
    summary:
      "Matching ve gönüllülük değerini onboarding deneyiminde daha net göstermek istiyoruz.",
    requesterMessage:
      "MVP positioning ve onboarding önceliklerini netleştirmek\nTercih edilen saatler: 10 Eylül Perşembe · 13:00, 10 Eylül Perşembe · 10:30, 11 Eylül Cuma · 14:00\npreferredSlots:2026-09-10T13:00,2026-09-10T10:30,2026-09-11T14:00",
    status: MentorshipRequestStatus.Pending,
    mentorMessage: null,
    rejectionReason: null,
    createdAt: "2026-09-09T07:42:00.000Z",
    messages: [],
    recommendationSnapshot: null,
    ...overrides,
  };
}

function mockPage(tab: keyof typeof pagesByTab, data: MentorshipRequest[]) {
  pagesByTab[tab] = data;
}

function mockRequests(data: MentorshipRequest[]) {
  const pendingish = new Set([
    MentorshipRequestStatus.Pending,
    MentorshipRequestStatus.MoreInfoRequested,
    MentorshipRequestStatus.CounterProposed,
  ]);
  const closed = new Set([
    MentorshipRequestStatus.Declined,
    MentorshipRequestStatus.Withdrawn,
  ]);
  mockPage(
    "requests",
    data.filter((item) => pendingish.has(item.status)),
  );
  mockPage(
    "active",
    data.filter((item) => item.status === MentorshipRequestStatus.Accepted),
  );
  mockPage(
    "history",
    data.filter((item) => closed.has(item.status)),
  );
}

describe("MentorMentorshipsWorkspace", () => {
  beforeEach(() => {
    // The fixture's preferred times (10–11 Sep) must still be ahead to be picked.
    freezeDate("2026-09-08T09:00:00");
    navigation.search = "";
    mutateAsync.mockReset();
    vi.mocked(logMentorshipMeeting).mockReset();
    vi.mocked(updateMeeting).mockReset();
    mockPage("active", []);
    mockPage("requests", []);
    mockPage("history", []);
    vi.mocked(useMeetings).mockReturnValue(successQuery<MeetingItem[]>([]));
    vi.mocked(useMentorMeetingDuration).mockReturnValue({
      minutes: 45,
      ready: true,
    });
  });

  it("opens on the tab the link names, and on Aktif without one", () => {
    navigation.search = "tab=requests";
    const { unmount } = renderWithQueryClient(<MentorMentorshipsWorkspace />);
    expect(screen.getByRole("tab", { name: "Talepler" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    unmount();

    navigation.search = "";
    renderWithQueryClient(<MentorMentorshipsWorkspace />);
    expect(screen.getByRole("tab", { name: "Aktif" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("hides capacity and create actions, and keeps completed mentorships on Geçmiş", async () => {
    const user = userEvent.setup();
    mockPage("active", [
      request({
        id: "active-1",
        status: MentorshipRequestStatus.Accepted,
      }),
    ]);
    mockPage("history", [
      request({
        id: "past-1",
        organizationName: "HubC",
        supportArea: "Büyüme Stratejisi",
        status: MentorshipRequestStatus.Accepted,
      }),
      request({
        id: "withdrawn-1",
        organizationName: "HubC",
        supportArea: "Satış",
        status: MentorshipRequestStatus.Withdrawn,
      }),
    ]);
    vi.mocked(useMeetings).mockReturnValue(
      successQuery<MeetingItem[]>([
        {
          id: "open-meeting",
          organizationId: "org-1",
          mentorId: "mentor-1",
          mentorshipRequestId: "active-1",
          scheduledAt: "2099-08-30T11:00:00.000Z",
          durationMinutes: 45,
          status: MeetingStatus.Scheduled,
        },
        {
          id: "ended-meeting",
          organizationId: "org-1",
          mentorId: "mentor-1",
          mentorshipRequestId: "past-1",
          scheduledAt: "2020-01-01T10:00:00.000Z",
          durationMinutes: 45,
          status: MeetingStatus.Completed,
        },
      ]),
    );

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    expect(screen.getByText("Mentorluklarım")).toBeInTheDocument();
    expect(screen.queryByText("Kapasiteyi yönet")).not.toBeInTheDocument();
    expect(screen.queryByText("Mentorluk Oluştur")).not.toBeInTheDocument();
    expect(screen.queryByText("Mentorluk oluştur")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: "Mentor Havuzu" }),
    ).not.toBeInTheDocument();
    expect(await screen.findByText("Döngü")).toBeInTheDocument();
    // The meeting time is the card's link; no second "go to" link beside the name.
    expect(
      screen.queryByRole("link", { name: /^Talebi gör/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Mentorluğa git/)).not.toBeInTheDocument();
    expect(screen.queryByText("istenilen belgeler")).not.toBeInTheDocument();
    expect(screen.queryByText("Toplantı Transkripti")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Geçmiş" }));
    expect(
      await screen.findByText("Gülse Buran · Büyüme Stratejisi"),
    ).toBeInTheDocument();
    expect(screen.getByText("Gülse Buran · Satış")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Toplantı Transkripti/ }),
    ).toHaveAttribute("href", "/assistant?meetingId=ended-meeting");
    expect(
      screen.queryByRole("link", { name: "Notlar" }),
    ).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole("link", { name: "Dosyalar" })
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      "/mentorships/requests/past-1",
      "/mentorships/requests/withdrawn-1",
    ]);
    expect(
      screen
        .getAllByRole("link", { name: "HubC mentorluk geçmişi" })
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      "/meetings/research/about?id=ended-meeting",
      "/mentorships/requests/withdrawn-1",
    ]);
  });

  it("shows the same empty state on every tab, with Düzenli's start action inside it", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    const emptyCard = async (title: string) => {
      const card = (await screen.findByRole("heading", { name: title }))
        .parentElement;
      if (!card) throw new Error(`"${title}" is not inside a card`);
      expect(card).toHaveClass("border-dashed");
      return card;
    };

    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    await emptyCard("Şu an bekleyen bir talebin yok.");

    await user.click(screen.getByRole("tab", { name: "Aktif" }));
    await emptyCard("Aktif mentorluğunuz bulunmamaktadır.");
    expect(
      screen.queryByRole("heading", { name: "Aktif mentorluklar" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Geçmiş" }));
    await emptyCard("Henüz tamamlanan bir mentorluk yok.");

    await user.click(screen.getByRole("tab", { name: "Düzenli" }));
    const regular = await emptyCard("Düzenli mentorluğunuz bulunmamaktadır.");
    expect(
      within(regular).getByRole("button", {
        name: "Düzenli mentorluk başlat",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Düzenli mentorluklar" }),
    ).not.toBeInTheDocument();
  });

  it("reviews a request, lets the mentor pick a preferred time, then moves it to Aktif", async () => {
    const user = userEvent.setup();
    const pending = request();
    mockRequests([pending]);
    mutateAsync.mockImplementation(async () => {
      mockRequests([
        request({ id: "req-1", status: MentorshipRequestStatus.Accepted }),
      ]);
      vi.mocked(useMeetings).mockReturnValue(
        successQuery<MeetingItem[]>([
          {
            id: "meeting-1",
            organizationId: "org-1",
            mentorId: "mentor-1",
            mentorshipRequestId: "req-1",
            scheduledAt: "2099-08-30T11:00:00.000Z",
            durationMinutes: 45,
            meetLink: "https://meet.google.com/abc-defg-hij",
            status: MeetingStatus.Scheduled,
          },
        ]),
      );
    });
    vi.mocked(logMentorshipMeeting).mockResolvedValue({
      id: "meeting-1",
      organizationId: "org-1",
      mentorshipRequestId: "req-1",
      scheduledAt: "2099-08-30T11:00:00.000Z",
      durationMinutes: 45,
      meetLink: "https://meet.google.com/abc-defg-hij",
      status: MeetingStatus.Scheduled,
    });

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    expect(await screen.findByText("Yeni talepler")).toBeInTheDocument();
    expect(
      screen.getByText(/Gelen talepler tek görüşme içindir/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Kabul et" }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Talebi incele" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Tek görüşme")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Talebi incele" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      within(screen.getByRole("dialog")).getByText(
        /Kabul etmek uzun dönemli mentorluk başlatmaz/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Mentee’nin tercih ettiği saatler"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Önce bir saat seç" }),
    ).toBeDisabled();

    await user.click(
      screen.getByRole("button", { name: "10 Eyl 13:00–13:45" }),
    );
    await user.type(
      screen.getByPlaceholderText("https://meet.google.com/..."),
      "https://meet.google.com/abc-defg-hij",
    );
    await user.click(
      screen.getByRole("button", {
        name: "Bu saati onaylıyorum: 10 Eyl 13:00–13:45",
      }),
    );

    expect(mutateAsync).toHaveBeenCalledWith({
      id: "req-1",
      status: MentorshipRequestStatus.Accepted,
      message: "Görüşme saati: 2026-09-10T13:00",
      requestedDocuments: [],
    });
    expect(logMentorshipMeeting).toHaveBeenCalledWith(
      "req-1",
      expect.objectContaining({
        durationMinutes: 45,
        meetLink: "https://meet.google.com/abc-defg-hij",
        transcribeRequested: false,
      }),
    );
    expect(screen.getByRole("tab", { name: "Aktif" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(await screen.findByText("Döngü")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lets the mentor propose alternative times instead of accepting mentee slots", async () => {
    freezeDate("2026-09-08T05:00:00");
    const user = userEvent.setup();
    mockRequests([request()]);
    mutateAsync.mockResolvedValue(
      request({ status: MentorshipRequestStatus.CounterProposed }),
    );
    const day = upcomingPreferenceDays()[0]?.value;
    expect(day).toBeTruthy();

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    await user.click(screen.getByRole("button", { name: "Talebi incele" }));
    await user.click(
      screen.getByRole("button", { name: "Kendi saatimi öner" }),
    );

    await user.selectOptions(screen.getByLabelText("1. öneri günü"), day!);
    const timeInput = screen.getByLabelText("1. öneri saati");
    await user.clear(timeInput);
    await user.type(timeInput, "15:00");
    await user.click(screen.getByRole("button", { name: "Önerileri gönder" }));

    expect(mutateAsync).toHaveBeenCalledWith({
      id: "req-1",
      status: MentorshipRequestStatus.CounterProposed,
      message: expect.stringMatching(
        new RegExp(
          `^Önerdiğiniz saatlerde maalesef uygun değilim\\.[\\s\\S]*\\nproposedSlots:${day}T15:00$`,
        ),
      ),
      requestedDocuments: [],
    });
    expect(logMentorshipMeeting).not.toHaveBeenCalled();
  });

  it("lets the mentor ask for information and documents before deciding", async () => {
    const user = userEvent.setup();
    mockRequests([request()]);
    mutateAsync.mockResolvedValue(
      request({ status: MentorshipRequestStatus.MoreInfoRequested }),
    );

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    await user.click(screen.getByRole("button", { name: "Talebi incele" }));
    await user.click(screen.getByRole("button", { name: "Bilgi iste" }));
    expect(screen.getByRole("button", { name: "Gönder" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Belge ekle" }));
    await user.type(screen.getByPlaceholderText("1. belge adı"), "Pitch deck");
    await user.click(screen.getByRole("button", { name: "Gönder" }));

    expect(mutateAsync).toHaveBeenCalledWith({
      id: "req-1",
      status: MentorshipRequestStatus.MoreInfoRequested,
      message: "Görüşmeden önce aşağıdaki belgeleri paylaşır mısın?",
      requestedDocuments: ["Pitch deck"],
    });
    expect(logMentorshipMeeting).not.toHaveBeenCalled();
  });

  it("reads in English, review dialog included", async () => {
    const user = userEvent.setup();
    mockRequests([request()]);

    renderWithQueryClient(
      <InLocale locale="en">
        <MentorMentorshipsWorkspace />
      </InLocale>,
    );

    expect(
      screen.getByRole("heading", { name: "My mentorships" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Requests" }));
    expect(
      await screen.findByRole("heading", { name: "New requests" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Review request" }));
    expect(screen.getByText("Request details")).toBeInTheDocument();
    expect(screen.getByText("Times the mentee prefers")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Propose my own time" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Pick a time first" }),
    ).toBeDisabled();
  });

  it("shows waiting state when mentor already proposed alternative times", async () => {
    const user = userEvent.setup();
    mockRequests([
      request({
        status: MentorshipRequestStatus.CounterProposed,
        mentorMessage:
          "proposedSlots:2026-09-12T15:00\nMentörün önerdiği saatler: 12 Eylül Cumartesi · 15:00",
      }),
    ]);

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    expect(screen.getByText("Mentee yanıtı bekleniyor")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Talebi incele" }),
    ).not.toBeInTheDocument();
  });

  it("lets the mentor plan the meeting of an accepted request that has none", async () => {
    freezeDate("2026-09-08T09:00:00");
    const user = userEvent.setup();
    // The backend lists an accepted request with no meeting under Talepler.
    mockRequests([]);
    mockPage("requests", [
      request({ id: "req-stuck", status: MentorshipRequestStatus.Accepted }),
    ]);
    vi.mocked(logMentorshipMeeting).mockResolvedValue({
      id: "meeting-9",
      organizationId: "org-1",
      mentorshipRequestId: "req-stuck",
      scheduledAt: "2026-09-10T07:00:00.000Z",
      durationMinutes: 45,
      status: MeetingStatus.Scheduled,
    });

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    expect(
      await screen.findByText(/görüşme saati henüz planlanmadı/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Görüşme planla:/ }));

    const dialog = screen.getByRole("dialog");
    const save = within(dialog).getByRole("button", {
      name: "Görüşmeyi planla",
    });
    expect(save).toBeDisabled();

    const day = upcomingPreferenceDays(new Date("2026-09-08T09:00:00")).at(2);
    expect(day).toBeDefined();
    await user.selectOptions(
      within(dialog).getByRole("combobox", { name: "Gün" }),
      day?.value ?? "",
    );
    fireEvent.change(within(dialog).getByLabelText("Saat"), {
      target: { value: "10:00" },
    });
    await user.type(
      within(dialog).getByPlaceholderText("https://meet.google.com/..."),
      " https://meet.google.com/abc-defg-hij ",
    );
    await user.click(save);

    expect(logMentorshipMeeting).toHaveBeenCalledWith("req-stuck", {
      scheduledAt: "2026-09-10T07:00:00.000Z",
      durationMinutes: 45,
      status: MeetingStatus.Scheduled,
      meetLink: "https://meet.google.com/abc-defg-hij",
      transcribeRequested: false,
    });
    expect(
      await screen.findByRole("tab", { name: "Aktif", selected: true }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the plan dialog with Vazgeç or Escape without booking", async () => {
    const user = userEvent.setup();
    mockRequests([]);
    mockPage("requests", [
      request({ id: "req-stuck", status: MentorshipRequestStatus.Accepted }),
    ]);

    renderWithQueryClient(<MentorMentorshipsWorkspace />);
    await user.click(screen.getByRole("tab", { name: "Talepler" }));

    await user.click(
      await screen.findByRole("button", { name: /Görüşme planla:/ }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Vazgeç",
      }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Görüşme planla:/ }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("combobox", { name: "Gün" }),
    );
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(logMentorshipMeeting).not.toHaveBeenCalled();
  });

  it("lets the mentor close an accepted request that has no meeting, with a reason", async () => {
    const user = userEvent.setup();
    mockRequests([]);
    mockPage("requests", [
      request({ id: "req-stuck", status: MentorshipRequestStatus.Accepted }),
    ]);
    mutateAsync.mockResolvedValue({});

    renderWithQueryClient(<MentorMentorshipsWorkspace />);
    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    await user.click(
      await screen.findByRole("button", { name: /Talebi kapat:/ }),
    );

    const dialog = screen.getByRole("dialog");
    const save = within(dialog).getByRole("button", { name: "Talebi kapat" });
    expect(save).toBeDisabled();
    await user.type(
      within(dialog).getByLabelText("Ekibe nedenini yaz"),
      "Düzenli mentorluğa geçtik",
    );
    await user.click(save);

    expect(mutateAsync).toHaveBeenCalledWith({
      id: "req-stuck",
      status: MentorshipRequestStatus.Declined,
      message: "Düzenli mentorluğa geçtik",
      requestedDocuments: [],
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(logMentorshipMeeting).not.toHaveBeenCalled();
  });

  it("keeps the close dialog open with the backend's reason when it is refused", async () => {
    const user = userEvent.setup();
    mockRequests([]);
    mockPage("requests", [
      request({ id: "req-stuck", status: MentorshipRequestStatus.Accepted }),
    ]);
    mutateAsync.mockRejectedValue(new Error("Bu talebin bir görüşmesi var."));

    renderWithQueryClient(<MentorMentorshipsWorkspace />);
    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    await user.click(
      await screen.findByRole("button", { name: /Talebi kapat:/ }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Talebi kapat Döngü",
    });
    const reason = within(dialog).getByLabelText("Ekibe nedenini yaz");
    expect(reason).toHaveFocus();
    await user.type(reason, "Kapatıyorum");
    await user.click(
      within(dialog).getByRole("button", { name: "Talebi kapat" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Bu talebin bir görüşmesi var.",
    );
    expect(reason).toHaveAttribute("aria-invalid", "true");

    await user.click(within(dialog).getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("links an active mentorship without a meeting to its request", async () => {
    mockPage("active", [
      request({ id: "active-2", status: MentorshipRequestStatus.Accepted }),
    ]);

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    const link = await screen.findByRole("link", {
      name: "Talebi gör: Döngü",
    });
    expect(link).toHaveAttribute("href", "/mentorships/requests/active-2");
    expect(link).toHaveTextContent("Talebi gör");
  });

  it("lets the mentor add a meet link later from Aktif", async () => {
    const user = userEvent.setup();
    mockRequests([
      request({ id: "req-1", status: MentorshipRequestStatus.Accepted }),
    ]);
    vi.mocked(useMeetings).mockReturnValue(
      successQuery<MeetingItem[]>([
        {
          id: "meeting-open",
          organizationId: "org-1",
          mentorId: "mentor-1",
          mentorshipRequestId: "req-1",
          scheduledAt: "2099-08-30T11:00:00.000Z",
          durationMinutes: 45,
          status: MeetingStatus.Scheduled,
        },
      ]),
    );
    vi.mocked(updateMeeting).mockResolvedValue({
      id: "meeting-open",
      organizationId: "org-1",
      mentorshipRequestId: "req-1",
      scheduledAt: "2099-08-30T11:00:00.000Z",
      durationMinutes: 45,
      meetLink: "https://meet.google.com/xyz",
      status: MeetingStatus.Scheduled,
    });

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    await user.click(
      await screen.findByRole("button", { name: "Meet linki ekle" }),
    );
    await user.type(
      screen.getByPlaceholderText("https://meet.google.com/..."),
      "https://meet.google.com/xyz",
    );
    await user.click(screen.getByRole("button", { name: "Kaydet" }));

    expect(updateMeeting).toHaveBeenCalledWith("meeting-open", {
      meetLink: "https://meet.google.com/xyz",
      transcribeRequested: false,
    });
  });

  it("books the accepted time for the mentor's own meeting length", async () => {
    vi.mocked(useMentorMeetingDuration).mockReturnValue({
      minutes: 30,
      ready: true,
    });
    const user = userEvent.setup();
    mockRequests([request()]);
    mutateAsync.mockResolvedValue({});
    vi.mocked(logMentorshipMeeting).mockResolvedValue({
      id: "meeting-1",
      organizationId: "org-1",
      mentorshipRequestId: "req-1",
      scheduledAt: "2026-09-10T10:00:00.000Z",
      durationMinutes: 30,
      status: MeetingStatus.Scheduled,
    });

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    await user.click(
      await screen.findByRole("button", { name: "Talebi incele" }),
    );
    await user.click(
      screen.getByRole("button", { name: "10 Eyl 13:00–13:30" }),
    );
    await user.click(
      screen.getByRole("button", {
        name: "Bu saati onaylıyorum: 10 Eyl 13:00–13:30",
      }),
    );

    expect(logMentorshipMeeting).toHaveBeenCalledWith(
      "req-1",
      expect.objectContaining({ durationMinutes: 30 }),
    );
  });

  it("requests a transcript bot when the mentor checks the box on accept", async () => {
    const user = userEvent.setup();
    mockRequests([request()]);
    mutateAsync.mockResolvedValue({});
    vi.mocked(logMentorshipMeeting).mockResolvedValue({
      id: "meeting-1",
      organizationId: "org-1",
      mentorshipRequestId: "req-1",
      scheduledAt: "2026-09-10T13:00:00.000Z",
      durationMinutes: 45,
      meetLink: "https://meet.google.com/abc-defg-hij",
      status: MeetingStatus.Scheduled,
    });

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    await user.click(screen.getByRole("button", { name: "Talebi incele" }));
    await user.click(
      screen.getByRole("button", { name: "10 Eyl 13:00–13:45" }),
    );
    await user.type(
      screen.getByPlaceholderText("https://meet.google.com/..."),
      "https://meet.google.com/abc-defg-hij",
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: /Toplantının transkriptinin çıkarılmasını istiyorum/,
      }),
    );
    await user.click(
      screen.getByRole("button", { name: /^Bu saati onaylıyorum:/ }),
    );

    expect(logMentorshipMeeting).toHaveBeenCalledWith(
      "req-1",
      expect.objectContaining({
        meetLink: "https://meet.google.com/abc-defg-hij",
        transcribeRequested: true,
      }),
    );
  });

  it("requests a transcript bot when the mentor checks the box while adding a meet link", async () => {
    const user = userEvent.setup();
    mockRequests([
      request({ id: "req-1", status: MentorshipRequestStatus.Accepted }),
    ]);
    vi.mocked(useMeetings).mockReturnValue(
      successQuery<MeetingItem[]>([
        {
          id: "meeting-open",
          organizationId: "org-1",
          mentorId: "mentor-1",
          mentorshipRequestId: "req-1",
          scheduledAt: "2099-08-30T11:00:00.000Z",
          durationMinutes: 45,
          status: MeetingStatus.Scheduled,
        },
      ]),
    );
    vi.mocked(updateMeeting).mockResolvedValue({
      id: "meeting-open",
      organizationId: "org-1",
      mentorshipRequestId: "req-1",
      scheduledAt: "2099-08-30T11:00:00.000Z",
      durationMinutes: 45,
      meetLink: "https://meet.google.com/xyz",
      transcribeRequested: true,
      status: MeetingStatus.Scheduled,
    });

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    await user.click(
      await screen.findByRole("button", { name: "Meet linki ekle" }),
    );
    await user.type(
      screen.getByPlaceholderText("https://meet.google.com/..."),
      "https://meet.google.com/xyz",
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: /Toplantının transkriptinin çıkarılmasını istiyorum/,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Kaydet" }));

    expect(updateMeeting).toHaveBeenCalledWith("meeting-open", {
      meetLink: "https://meet.google.com/xyz",
      transcribeRequested: true,
    });
  });

  it("turns on transcription when editing an existing meet link", async () => {
    const user = userEvent.setup();
    mockRequests([
      request({ id: "req-1", status: MentorshipRequestStatus.Accepted }),
    ]);
    vi.mocked(useMeetings).mockReturnValue(
      successQuery<MeetingItem[]>([
        {
          id: "meeting-1",
          organizationId: "org-1",
          mentorId: "mentor-1",
          mentorshipRequestId: "req-1",
          scheduledAt: "2099-08-30T11:00:00.000Z",
          durationMinutes: 45,
          meetLink: "https://meet.google.com/old-old-old",
          transcribeRequested: false,
          status: MeetingStatus.Scheduled,
        },
      ]),
    );
    vi.mocked(updateMeeting).mockResolvedValue({
      id: "meeting-1",
      organizationId: "org-1",
      mentorshipRequestId: "req-1",
      scheduledAt: "2099-08-30T11:00:00.000Z",
      durationMinutes: 45,
      meetLink: "https://meet.google.com/xyz",
      transcribeRequested: true,
      status: MeetingStatus.Scheduled,
    });

    renderWithQueryClient(<MentorMentorshipsWorkspace />);

    await user.click(
      await screen.findByRole("button", { name: "Meet linkini düzenle" }),
    );
    await user.click(
      screen.getByRole("checkbox", {
        name: /Toplantının transkriptinin çıkarılmasını istiyorum/,
      }),
    );
    await user.click(screen.getByRole("button", { name: "Kaydet" }));

    expect(updateMeeting).toHaveBeenCalledWith("meeting-1", {
      meetLink: "https://meet.google.com/old-old-old",
      transcribeRequested: true,
    });
  });
});

it("distinguishes incoming requests by their recorded program", async () => {
  mockRequests([
    request({ programId: "p-1", programName: "Program Alpha" }),
    request({ id: "req-2", programId: "p-2", programName: "Program Beta" }),
  ]);
  renderWithQueryClient(<MentorMentorshipsWorkspace />);
  await userEvent.setup().click(screen.getByRole("tab", { name: "Talepler" }));
  expect(await screen.findByText("Program Alpha")).toBeInTheDocument();
  expect(screen.getByText("Program Beta")).toBeInTheDocument();
});
