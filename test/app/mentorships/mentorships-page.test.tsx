import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import MentorshipsPage from "@/app/mentorships/page";
import { useMeetings } from "@/hooks/use-meetings";
import { useMentors } from "@/hooks/use-mentors";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import type { MentorProfile } from "@/interfaces/mentor";
import {
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import { getMentorRequestsPage } from "@/lib/client/mentor-requests";
import { MentorshipFormat } from "@/types/mentor-request";
import { mentorProfile } from "@test/fixtures/mentors";
import { loadingQuery, successQuery } from "@test/mocks/query-results";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

const pagesByTab = vi.hoisted(() => ({
  active: [] as MentorshipRequest[],
  requests: [] as MentorshipRequest[],
  history: [] as MentorshipRequest[],
}));

vi.mock("@/components/hoc/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

const navigation = vi.hoisted(() => ({ search: "tab=active" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/mentorships",
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

const sessionState = vi.hoisted(() => ({
  session: null,
  isLoading: false,
}));

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => sessionState.session,
  useSession: () => sessionState,
}));

vi.mock("@/hooks/use-mentors", () => ({
  useMentors: vi.fn(),
}));

vi.mock("@/hooks/use-meetings", () => ({
  useMeetings: vi.fn(),
  MEETINGS_QUERY_KEY: ["meetings"],
}));

vi.mock("@/lib/client/meetings", () => ({
  cancelMeeting: vi.fn(),
  getMeetingFeedback: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/client/mentor-requests", () => ({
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

vi.mock("@/lib/client/mentorships", () => ({
  getRegularMentorships: vi.fn(async () => []),
}));

function request(
  overrides: Partial<MentorshipRequest> = {},
): MentorshipRequest {
  return {
    id: "req-1",
    requesterId: "requester-1",
    organizationId: "org-1",
    mentorId: "mentor-1",
    mentorName: "Leyla Aksoy",
    mentorshipFormat: MentorshipFormat.SingleMeeting,
    supportArea: "İş modeli ve strateji",
    status: MentorshipRequestStatus.Accepted,
    mentorMessage: null,
    rejectionReason: null,
    createdAt: "2026-08-17T09:49:54.374504Z",
    messages: [],
    recommendationSnapshot: null,
    ...overrides,
  };
}

function mockPage(tab: keyof typeof pagesByTab, data: MentorshipRequest[]) {
  pagesByTab[tab] = data;
}

function mockMentors(data: MentorProfile[]) {
  vi.mocked(useMentors).mockReturnValue(successQuery(data));
}

function mockMeetings(data: MeetingItem[]) {
  vi.mocked(useMeetings).mockReturnValue(successQuery(data));
}

/** Every link's target on the page, for links named by a formatted date. */
function linkHrefs() {
  return screen.getAllByRole("link").map((link) => link.getAttribute("href"));
}

describe("MentorshipsPage", () => {
  beforeEach(() => {
    navigation.search = "tab=active";
    sessionState.isLoading = false;
    vi.mocked(getMentorRequestsPage).mockClear();
    mockMentors([]);
    mockPage("active", []);
    mockPage("requests", []);
    mockPage("history", []);
    mockMeetings([]);
  });

  it("reads in English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <MentorshipsPage />
      </InLocale>,
    );

    expect(
      screen.getByRole("tab", { name: "Mentor pool" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Looking for a new mentor?")).toBeInTheDocument();
    expect(
      await screen.findByText("You have no active mentorships."),
    ).toBeInTheDocument();
  });

  function openMeeting(
    requestId: string,
    overrides: Partial<MeetingItem> = {},
  ): MeetingItem {
    return {
      id: `meeting-${requestId}`,
      organizationId: "org-1",
      mentorId: "mentor-1",
      mentorshipRequestId: requestId,
      scheduledAt: "2099-08-30T11:00:00.000Z",
      durationMinutes: 45,
      meetLink: null,
      status: MeetingStatus.Scheduled,
      ...overrides,
    };
  }

  it("lists every mentorship request, not just the dashboard's first two", async () => {
    mockPage("active", [
      request({ id: "1", mentorName: "Leyla Aksoy" }),
      request({ id: "2", mentorName: "Ece Demir", mentorId: "mentor-2" }),
      request({ id: "3", mentorName: "Burak Yalçın", mentorId: "mentor-3" }),
    ]);
    mockMeetings([
      openMeeting("1"),
      openMeeting("2", { mentorId: "mentor-2" }),
      openMeeting("3", { mentorId: "mentor-3" }),
    ]);

    renderWithQueryClient(<MentorshipsPage />);

    await waitFor(() => {
      expect(screen.getByText("Leyla Aksoy")).toBeInTheDocument();
    });
    expect(screen.getByText("Ece Demir")).toBeInTheDocument();
    expect(screen.getByText("Burak Yalçın")).toBeInTheDocument();
  });

  it("links each request with a meeting to the meeting context page", async () => {
    mockPage("active", [
      request({
        id: "req-42",
        summary: "Finansal modeli netleştiremiyoruz.",
        recommendationSnapshot: {
          matchingMethod: "PROFILE",
          matchingModel: null,
          generatedAt: "2026-09-01T10:00:00.000Z",
          startupName: "Nova",
          startupSector: null,
          startupStage: null,
          startupSummary: null,
          startupTechnologies: [],
        },
      }),
    ]);
    mockMeetings([openMeeting("req-42")]);

    renderWithQueryClient(<MentorshipsPage />);

    await waitFor(() => {
      expect(linkHrefs()).toContain("/meetings/research?id=meeting-req-42");
    });
    expect(
      screen.queryByRole("link", { name: /^Talebi gör/ }),
    ).not.toBeInTheDocument();
  });

  it("links a mentorship without a meeting to its request", async () => {
    mockPage("active", [request({ id: "req-7", mentorName: "Leyla Aksoy" })]);
    mockMeetings([]);

    renderWithQueryClient(<MentorshipsPage />);

    const link = await screen.findByRole("link", {
      name: "Talebi gör: Leyla Aksoy",
    });
    expect(link).toHaveAttribute("href", "/mentor-request/status?id=req-7");
    expect(link).toHaveTextContent("Talebi gör");
  });

  it("links calendar-origin active cards to the meeting context page", async () => {
    mockPage("active", [
      request({
        id: "req-cal",
        supportArea: "Takvim toplantısı",
        summary: "Takvim toplantısı",
        mentorMessage: "Takvimden oluşturuldu",
      }),
    ]);
    mockMeetings([openMeeting("req-cal", { id: "meeting-cal" })]);

    renderWithQueryClient(<MentorshipsPage />);

    await waitFor(() => {
      expect(linkHrefs()).toContain("/meetings/research?id=meeting-cal");
    });
  });

  it("shows the meeting link on the Aktif tab for the whole startup", async () => {
    mockPage("active", [request({ id: "req-42" })]);
    mockMeetings([
      openMeeting("req-42", {
        id: "meeting-1",
        meetLink: "https://meet.google.com/abc-defg-hij",
      }),
    ]);

    renderWithQueryClient(<MentorshipsPage />);

    expect(
      await screen.findByRole("link", {
        name: "https://meet.google.com/abc-defg-hij",
      }),
    ).toHaveAttribute("href", "https://meet.google.com/abc-defg-hij");
  });

  it("links the active meeting time to the call context page", async () => {
    mockPage("active", [request({ id: "req-42" })]);
    mockMeetings([
      openMeeting("req-42", {
        id: "meeting-9",
        scheduledAt: "2099-08-30T11:00:00.000Z",
      }),
    ]);

    renderWithQueryClient(<MentorshipsPage />);

    expect(await screen.findByRole("link", { name: /·/ })).toHaveAttribute(
      "href",
      "/meetings/research?id=meeting-9",
    );
  });

  it("lets the team cancel the planned meeting with a reason", async () => {
    const user = userEvent.setup();
    mockPage("active", [request({ id: "req-42" })]);
    mockMeetings([openMeeting("req-42", { id: "meeting-9" })]);

    renderWithQueryClient(<MentorshipsPage />);
    await user.click(
      await screen.findByRole("button", { name: "Görüşmeyi iptal et" }),
    );

    expect(
      screen.getByRole("group", { name: "İptal nedeni" }),
    ).toBeInTheDocument();
  });

  it("shows an empty state when there are no active mentorships", async () => {
    mockPage("active", []);

    renderWithQueryClient(<MentorshipsPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Aktif mentorluğunuz bulunmamaktadır.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Aktif mentorluklar" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText(/Mentor, uzmanlık veya konu ara/),
    ).not.toBeInTheDocument();
  });

  it("waits for the session, so a mentor never fires the mentee requests query", () => {
    sessionState.isLoading = true;

    renderWithQueryClient(<MentorshipsPage />);

    expect(screen.getByText("Yükleniyor...")).toBeInTheDocument();
    expect(getMentorRequestsPage).not.toHaveBeenCalled();
  });

  it("shows a loading state while the query is in flight", () => {
    vi.mocked(useMeetings).mockReturnValue(loadingQuery());

    renderWithQueryClient(<MentorshipsPage />);

    expect(screen.getByText("Yükleniyor...")).toBeInTheDocument();
  });

  it("separates pending requests into the Talepler tab", async () => {
    const user = userEvent.setup();
    mockPage("active", []);
    mockPage("requests", [
      request({
        id: "pending-1",
        mentorName: "Ece Demir",
        status: MentorshipRequestStatus.Pending,
      }),
    ]);

    renderWithQueryClient(<MentorshipsPage />);
    expect(screen.queryByText("Ece Demir")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Talepler" }));
    expect(await screen.findByText("Ece Demir")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ece Demir/ })).toHaveAttribute(
      "href",
      "/mentor-request/status?id=pending-1",
    );
  });

  it("opens a request with proposed times where one can be picked", async () => {
    navigation.search = "tab=requests";
    mockPage("requests", [
      request({
        id: "proposed-1",
        mentorName: "Ece Demir",
        status: MentorshipRequestStatus.CounterProposed,
      }),
    ]);

    renderWithQueryClient(<MentorshipsPage />);

    expect(
      await screen.findByRole("link", { name: /Mentör saat önerdi/ }),
    ).toHaveAttribute("href", "/mentor-request/status?id=proposed-1");
  });

  it("tells the team the mentor plans the time of an accepted request with no meeting", async () => {
    const user = userEvent.setup();
    mockPage("active", []);
    mockPage("requests", [
      request({
        id: "accepted-1",
        mentorName: "Ece Demir",
        status: MentorshipRequestStatus.Accepted,
      }),
    ]);

    renderWithQueryClient(<MentorshipsPage />);
    await user.click(screen.getByRole("tab", { name: "Talepler" }));

    expect(
      await screen.findByText("Onaylandı — görüşme saatini mentor planlayacak"),
    ).toBeInTheDocument();
  });

  it("lists backend mentors on the Mentor Havuzu tab", async () => {
    mockMentors([mentorProfile]);
    const user = userEvent.setup();

    renderWithQueryClient(<MentorshipsPage />);
    await user.click(screen.getByRole("tab", { name: "Mentor Havuzu" }));

    expect(
      screen.getByRole("link", { name: /Dr. Kemal Arslan/ }),
    ).toHaveAttribute("href", `/mentors/${mentorProfile.id}`);
    expect(screen.queryByText(/Maks\./)).not.toBeInTheDocument();
  });

  it("opens on Mentor Havuzu, the first tab, when the link names no tab", () => {
    navigation.search = "";
    mockMentors([mentorProfile]);

    renderWithQueryClient(<MentorshipsPage />);

    expect(screen.getByRole("tab", { name: "Mentor Havuzu" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tab", { name: "Aktif" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(
      screen.getByRole("link", { name: /Dr. Kemal Arslan/ }),
    ).toBeInTheDocument();
  });

  it("moves ended meetings to Geçmiş with info and evaluate links", async () => {
    const user = userEvent.setup();
    mockPage("active", [
      request({
        id: "active-1",
        mentorName: "Nihan Öztürk",
        supportArea: "UX/UI & Ürün Konumlandırma",
      }),
    ]);
    mockPage("history", [
      request({
        id: "past-1",
        mentorId: "mentor-past",
        mentorName: "Deniz Aksoy",
        supportArea: "Büyüme Stratejisi",
      }),
      request({
        id: "withdrawn-1",
        mentorName: "Ayşe Kara",
        supportArea: "Satış",
        status: MentorshipRequestStatus.Withdrawn,
      }),
    ]);
    mockMeetings([
      openMeeting("active-1"),
      {
        id: "ended-meeting",
        organizationId: "org-1",
        mentorId: "mentor-past",
        mentorshipRequestId: "past-1",
        scheduledAt: "2020-01-01T10:00:00.000Z",
        durationMinutes: 45,
        status: MeetingStatus.Completed,
      },
    ]);

    renderWithQueryClient(<MentorshipsPage />);

    expect(await screen.findByText("Nihan Öztürk")).toBeInTheDocument();
    expect(
      screen.queryByText("Yakın zamanda tamamlanan"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Deniz Aksoy/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Geçmiş" }));

    expect(screen.getByText("Yakın zamanda tamamlanan")).toBeInTheDocument();
    expect(
      await screen.findByText(/Deniz Aksoy · Büyüme Stratejisi/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Görüşme hakkında bilgi" }),
    ).toHaveAttribute("href", "/meetings/research/about?id=ended-meeting");
    expect(
      await screen.findByRole("link", { name: "Görüşmeyi değerlendir" }),
    ).toHaveAttribute("href", "/meetings/research/feedback?id=ended-meeting");
    expect(screen.getByText(/Ayşe Kara · Satış/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Talebi aç →" })).toHaveAttribute(
      "href",
      "/mentor-request/status?id=withdrawn-1",
    );
    expect(screen.queryByText("Nihan Öztürk")).not.toBeInTheDocument();
  });
});
