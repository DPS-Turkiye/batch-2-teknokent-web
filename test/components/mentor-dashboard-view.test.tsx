import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MentorDashboardView } from "@/components/mentor-dashboard-view";
import { useMentorDashboard } from "@/hooks/use-mentor-dashboard";
import { useMentorRequestPause } from "@/hooks/use-mentor-request-pause";
import { ActionItemStatus, type ActionItem } from "@/interfaces/action-item";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  MentorDecisionMode,
  MentorshipRequestStatus,
  type MentorshipRequest,
} from "@/interfaces/mentorship-request";
import type { DecisionSlotOption } from "@/lib/mentor-availability-days";
import { MentorshipFormat } from "@/types/mentor-request";
import { loadingQuery, successQuery } from "@test/mocks/query-results";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock(
  "@/hooks/use-recording-consent",
  () => import("@test/mocks/recording-consent"),
);
vi.mock("@/components/mentor-dashboard/assign-task-button", () => ({
  AssignTaskButton: ({
    requestId,
    startupName,
  }: {
    requestId: string;
    startupName: string;
  }) => (
    <button type="button" data-request-id={requestId}>
      Assign task to {startupName}
    </button>
  ),
}));

const menteePictureHref = vi.hoisted(() =>
  vi.fn<
    (person: {
      userId: string;
      organizationId: string | null | undefined;
    }) => string | null
  >(() => null),
);
vi.mock("@/hooks/use-profile-picture-links", () => ({
  useMenteePictureHref: () => menteePictureHref,
}));
afterEach(() => {
  menteePictureHref.mockReset();
  menteePictureHref.mockReturnValue(null);
});

vi.mock("@/components/hoc/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/dashboard/my-programs-panel", () => ({
  MyProgramsPanel: () => (
    <section aria-labelledby="home-programs-title">
      <h2 id="home-programs-title">Programlarım</h2>
    </section>
  ),
}));

vi.mock("@/components/dashboard/mentor-program-invitations", () => ({
  MentorProgramInvitations: () => null,
}));

vi.mock("@/components/meeting-proposal-cards", () => ({
  MeetingProposalCards: () => <section aria-label="Görüşme önerileri" />,
}));

const requestPause: ReturnType<typeof useMentorRequestPause> = {
  paused: false,
  loadFailed: false,
  saveFailed: false,
  toggle: vi.fn(),
  resume: vi.fn(),
};
vi.mock("@/hooks/use-mentor-request-pause", () => ({
  useMentorRequestPause: vi.fn(() => requestPause),
}));
vi.mock("@/hooks/use-mentor-dashboard", () => ({
  useMentorDashboard: vi.fn(),
}));

function request(
  overrides: Partial<MentorshipRequest> = {},
): MentorshipRequest {
  return {
    id: "request-1",
    requesterId: "mentee-1",
    requesterName: "Selin Kaya",
    organizationId: "org-1",
    organizationName: "Kavun",
    mentorId: "mentor-1",
    mentorName: "Nihan Öztürk",
    mentorshipFormat: MentorshipFormat.SingleMeeting,
    supportArea: "UX Stratejisi",
    summary: "Onboarding akışını yeniden kurgulamak istiyoruz.",
    status: MentorshipRequestStatus.Pending,
    mentorMessage: null,
    rejectionReason: null,
    createdAt: "2026-09-08T10:42:00.000Z",
    messages: [],
    recommendationSnapshot: {
      matchingMethod: "pgvector",
      matchingModel: null,
      generatedAt: "2026-09-08T10:42:00.000Z",
      startupName: "Kavun",
      startupSector: "B2C",
      startupStage: "Pre-seed",
      startupSummary: "Günlük alışkanlıkları takip eden bir mobil ürün.",
      startupTechnologies: ["Product Validation"],
    },
    ...overrides,
  };
}

function meeting(overrides: Partial<MeetingItem> = {}): MeetingItem {
  return {
    id: "meeting-1",
    organizationId: "org-1",
    organizationName: "Döngü",
    mentorshipRequestId: "request-1",
    scheduledAt: "2026-09-12T12:30:00.000Z",
    durationMinutes: 45,
    agenda: "UX Research Review",
    status: MeetingStatus.Scheduled,
    ...overrides,
  };
}

function actionItem(overrides: Partial<ActionItem> = {}): ActionItem {
  return {
    id: "action-1",
    organizationId: "org-1",
    organizationName: "Döngü",
    ownerId: "mentee-1",
    ownerName: "Gülse Buran",
    title: "Revize prototip",
    status: ActionItemStatus.Open,
    dueDate: "2026-09-20T09:00:00.000Z",
    createdAt: "2026-09-08T09:00:00.000Z",
    updatedAt: "2026-09-08T09:00:00.000Z",
    ...overrides,
  };
}

type Dashboard = ReturnType<typeof useMentorDashboard>;
type Decision = Dashboard["decision"];

const submitDecision = vi.fn<Decision["submitDecision"]>();
const selectRequest = vi.fn<Decision["selectRequest"]>();
const closeDecision = vi.fn<Decision["closeDecision"]>();
const selectSlot = vi.fn<Decision["selectSlot"]>();

const slotOptions: DecisionSlotOption[] = [
  {
    key: "2026-11-24T10:00",
    slot: { date: "2026-11-24", time: "10:00" },
    label: "24 Kas 10:00–10:45",
    available: true,
  },
  {
    key: "2026-11-25T14:00",
    slot: { date: "2026-11-25", time: "14:00" },
    label: "25 Kas 14:00–14:45",
    available: true,
  },
  {
    key: "2026-11-10T09:00",
    slot: { date: "2026-11-10", time: "09:00" },
    label: "10 Kas 09:00–09:45",
    available: false,
  },
];

function decisionState(
  selectedRequest: MentorshipRequest | null = null,
  overrides: Partial<Decision> = {},
): Decision {
  return {
    selectedRequest,
    decisionMode: null,
    decisionMessage: "",
    actionError: "",
    showAvailabilityStep: false,
    selectedSlots: [],
    isLoadingSlots: false,
    isPending: false,
    selectRequest,
    setDecisionMode: vi.fn<Decision["setDecisionMode"]>(),
    setDecisionMessage: vi.fn<Decision["setDecisionMessage"]>(),
    closeDecision,
    submitDecision,
    slotOptions: [],
    selectedSlot: null,
    selectSlot,
    canAccept: true,
    ...overrides,
  };
}

function mockDashboard(overrides: Partial<Dashboard> = {}) {
  const pending = [request()];
  const accepted = [
    request({ id: "request-2", status: MentorshipRequestStatus.Accepted }),
  ];
  // As the hook derives it, the next meeting is the first upcoming one.
  const upcomingMeetings = overrides.upcomingMeetings ?? [meeting()];
  const value: Dashboard = {
    firstName: "Nihan",
    greeting: "İyi akşamlar",
    pending,
    accepted,
    upcomingMeetings,
    weekMeetingCount: 1,
    mentorships: [
      {
        request: request({
          id: "request-2",
          organizationName: "Atlas AI",
          requesterName: "Emir Kaplan",
          supportArea: "Product Discovery",
          status: MentorshipRequestStatus.Accepted,
        }),
        actionItems: [actionItem({ id: "action-2", title: "Kullanıcı testi" })],
        openCount: 1,
        overdueCount: 0,
        progress: 40,
        ratio: { done: 2, total: 5 },
      },
    ],
    nextMeeting: upcomingMeetings[0],
    todayActions: [
      {
        id: "meeting-past",
        icon: "star",
        startup: "Döngü",
        detail: "UX Flow Review · değerlendirme bekliyor",
        chip: null,
        action: "Değerlendir",
        href: "/mentor-dashboard/calendar",
      },
      {
        id: "action-1",
        icon: "paper",
        startup: "Döngü",
        detail: "Revize prototip",
        chip: "Gecikti",
        action: "Hatırlat",
        href: "/mentorships",
      },
    ],
    openActionItems: [actionItem()],
    awaitingReview: [
      meeting({
        id: "meeting-past",
        scheduledAt: "2026-09-01T12:30:00.000Z",
        agenda: "UX Flow Review",
      }),
    ],
    isLoadingActionItems: false,
    isLoadingReviews: false,
    isLoadingToday: false,
    isLoadingTop: false,
    requestsQuery: successQuery([...pending, ...accepted]),
    meetingsQuery: successQuery([meeting()]),
    decision: decisionState(),
    ...overrides,
  };
  vi.mocked(useMentorDashboard).mockReturnValue(value);
  return value;
}

describe("MentorDashboardView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    submitDecision.mockResolvedValue(true);
  });

  it("greets the signed-in mentor with the time-of-day greeting", () => {
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getByText("İyi akşamlar, Nihan")).toBeInTheDocument();
  });

  it("reminds a mentor who paused new requests", () => {
    vi.mocked(useMentorRequestPause).mockReturnValueOnce({
      ...requestPause,
      paused: true,
    });
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    expect(
      screen.getByRole("region", { name: "Yeni talepleri duraklattın" }),
    ).toBeInTheDocument();
  });

  it("reads in English, drawer included", () => {
    mockDashboard({
      greeting: "Good evening",
      decision: decisionState(request()),
    });
    renderWithQueryClient(
      <InLocale locale="en">
        <MentorDashboardView />
      </InLocale>,
    );

    expect(screen.getByText("Good evening, Nihan")).toBeInTheDocument();
    expect(screen.getByText("Waiting on you today")).toBeInTheDocument();
    expect(screen.getByText("Startup work")).toBeInTheDocument();
    expect(screen.getByText("Meetings awaiting review")).toBeInTheDocument();
    expect(screen.getByText("Send me the transcript")).toBeInTheDocument();
    const drawer = screen.getByRole("dialog", { name: "Mentorship request" });
    expect(within(drawer).getByText("MENTORING NEED")).toBeInTheDocument();
    expect(
      within(drawer).getByRole("button", { name: "Accept meeting" }),
    ).toBeInTheDocument();
  });

  it("renders every dashboard section", () => {
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getByText("Bugün aksiyon bekleyen")).toBeInTheDocument();
    expect(screen.getByText("Yaklaşan görüşmeler")).toBeInTheDocument();
    expect(screen.getByText("Startup çalışmaları")).toBeInTheDocument();
    const startupLink = screen.getByRole("link", {
      name: "Startup’ı gör: Atlas AI",
    });
    expect(startupLink).toHaveAttribute(
      "href",
      "/mentorships/requests/request-2",
    );
    expect(startupLink).toHaveTextContent("Startup’ı gör");
    expect(screen.queryByText(/Mentorluğa git/)).not.toBeInTheDocument();
    expect(screen.getByText("Mentorluk talepleri")).toBeInTheDocument();
    expect(
      screen.getByText("Değerlendirme bekleyen görüşmeler"),
    ).toBeInTheDocument();
  });

  it("lists pending mentorship requests from the API", () => {
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getByText("Kavun")).toBeInTheDocument();
    expect(screen.getByText("Selin Kaya")).toBeInTheDocument();
    expect(screen.getByText("UX Stratejisi")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tümü (1) →" }),
    ).toBeInTheDocument();
  });

  it("opens a solo founder's profile from their picture, never a startup's picture", () => {
    menteePictureHref.mockImplementation(({ userId }) => `/people/${userId}`);
    mockDashboard({
      pending: [
        request({ id: "solo", requesterId: "selin", organizationName: null }),
        request({ id: "team", requesterId: "emir" }),
      ],
    });
    renderWithQueryClient(<MentorDashboardView />);

    const links = screen.getAllByRole("link", { name: /profilini aç$/ });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/people/selin");
    expect(links[0]).toHaveAccessibleName("Selin Kaya profilini aç");
  });

  it("notes when no mentorship request is pending", () => {
    mockDashboard({ pending: [] });
    renderWithQueryClient(<MentorDashboardView />);

    expect(
      screen.getByText("Bekleyen mentorluk talebi yok."),
    ).toBeInTheDocument();
  });

  it("lists upcoming meetings with their duration", () => {
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    const card = screen.getByText("UX Research Review").closest("article");
    expect(card).not.toBeNull();
    expect(within(card!).getByText(/45 dk/)).toBeInTheDocument();
  });

  it("notes when no meeting is upcoming", () => {
    mockDashboard({ upcomingMeetings: [] });
    renderWithQueryClient(<MentorDashboardView />);

    expect(
      screen.getByText("Yaklaşan görüşme bulunmuyor."),
    ).toBeInTheDocument();
  });

  it("shows a loading note while requests and meetings load", () => {
    mockDashboard({
      requestsQuery: loadingQuery(),
      meetingsQuery: loadingQuery(),
      isLoadingReviews: true,
    });
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getAllByText("Yükleniyor...")).toHaveLength(4);
  });

  it("holds both review lists on a loading note until the sent evaluations are known", () => {
    mockDashboard({ isLoadingReviews: true, isLoadingToday: true });
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getAllByText("Yükleniyor...")).toHaveLength(2);
    expect(
      screen.queryByRole("link", { name: "Değerlendir" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Değerlendirmeyi tamamla" }),
    ).not.toBeInTheDocument();
  });

  it("holds everything below the top blocks until those know their size", () => {
    mockDashboard({ isLoadingTop: true });
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText("Toplantı planla")).not.toBeInTheDocument();
    expect(screen.queryByText("Talebi incele")).not.toBeInTheDocument();
  });

  it("selects a request when its review button is used", async () => {
    const user = userEvent.setup();
    const value = mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    await user.click(screen.getByRole("button", { name: "Talebi incele" }));

    expect(selectRequest).toHaveBeenCalledWith(value.pending[0]);
  });

  it("shows the selected request's own detail in the drawer", () => {
    mockDashboard({ decision: decisionState(request()) });
    renderWithQueryClient(<MentorDashboardView />);

    expect(
      screen.getByRole("dialog", { name: "Mentorluk talebi" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Günlük alışkanlıkları takip eden bir mobil ürün."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Onboarding akışını yeniden kurgulamak istiyoruz."),
    ).toBeInTheDocument();
    expect(screen.getByText("Pre-seed · B2C")).toBeInTheDocument();
  });

  it("tells the mentor the request is for a single meeting, not a long-term mentorship", () => {
    mockDashboard({ decision: decisionState(request()) });
    renderWithQueryClient(<MentorDashboardView />);

    const drawer = screen.getByRole("dialog", { name: "Mentorluk talebi" });
    expect(within(drawer).getByText("Tek görüşme")).toBeInTheDocument();
    expect(
      within(drawer).getByText(/Kabul etmek uzun dönemli mentorluk başlatmaz/),
    ).toBeInTheDocument();
  });

  it("shows the mentee's own words under NEDEN BEN, not the machine lines", () => {
    mockDashboard({
      decision: decisionState(
        request({
          requesterMessage: [
            "Ürün ekibimizi kurarken yön arıyoruz.",
            "Tercih edilen saatler: 18 Eyl 14:00",
            "preferredSlots:2026-09-18T14:00",
          ].join("\n"),
        }),
        { slotOptions },
      ),
    });
    renderWithQueryClient(<MentorDashboardView />);

    const drawer = within(
      screen.getByRole("dialog", { name: "Mentorluk talebi" }),
    );
    expect(
      drawer.getByText("Ürün ekibimizi kurarken yön arıyoruz."),
    ).toBeInTheDocument();
    expect(drawer.queryByText(/preferredSlots:/)).not.toBeInTheDocument();
    expect(
      drawer.queryByText(/Tercih edilen saatler: 18 Eyl/),
    ).not.toBeInTheDocument();
    expect(drawer.getByText("TERCİH EDİLEN SAATLER")).toBeInTheDocument();
  });

  it("accepts the selected request", async () => {
    const user = userEvent.setup();
    mockDashboard({ decision: decisionState(request()) });
    renderWithQueryClient(<MentorDashboardView />);

    await user.click(
      screen.getByRole("button", { name: "Görüşmeyi kabul et" }),
    );

    expect(submitDecision).toHaveBeenCalledWith(MentorDecisionMode.Accept);
    expect(closeDecision).toHaveBeenCalled();
  });

  it("lists the mentee's times as choices, with none picked and accept disabled", () => {
    mockDashboard({
      decision: decisionState(request(), { slotOptions, canAccept: false }),
    });
    renderWithQueryClient(<MentorDashboardView />);

    const drawer = within(
      screen.getByRole("dialog", { name: "Mentorluk talebi" }),
    );
    const times = drawer.getAllByRole("radio");
    expect(times).toHaveLength(3);
    for (const time of times) expect(time).not.toBeChecked();
    expect(
      drawer.getByRole("radio", { name: /10 Kas 09:00–09:45/ }),
    ).toBeDisabled();
    expect(drawer.getByText("Geçti")).toBeInTheDocument();
    expect(
      drawer.getByText(
        "Görüşme saatini seç. Kabul ettiğinde görüşme bu saate planlanır.",
      ),
    ).toBeInTheDocument();
    const accept = drawer.getByRole("button", { name: "Önce bir saat seç" });
    expect(accept).toBeDisabled();
    expect(accept).toHaveAccessibleDescription(
      "Görüşme saatini seç. Kabul ettiğinde görüşme bu saate planlanır.",
    );
  });

  it("picks a time through the hook", async () => {
    const user = userEvent.setup();
    mockDashboard({
      decision: decisionState(request(), { slotOptions, canAccept: false }),
    });
    renderWithQueryClient(<MentorDashboardView />);

    await user.click(screen.getByRole("radio", { name: "25 Kas 14:00–14:45" }));

    expect(selectSlot).toHaveBeenCalledWith("2026-11-25T14:00");
    expect(submitDecision).not.toHaveBeenCalled();
  });

  it("names the picked time on the accept button and accepts it", async () => {
    const user = userEvent.setup();
    submitDecision.mockResolvedValue(true);
    const picked = slotOptions[0] ?? null;
    mockDashboard({
      decision: decisionState(request(), {
        slotOptions,
        selectedSlot: picked,
        canAccept: true,
      }),
    });
    renderWithQueryClient(<MentorDashboardView />);

    expect(
      screen.getByRole("radio", { name: "24 Kas 10:00–10:45" }),
    ).toBeChecked();
    await user.click(
      screen.getByRole("button", {
        name: "Bu saati onaylıyorum: 24 Kas 10:00–10:45",
      }),
    );

    expect(submitDecision).toHaveBeenCalledWith(MentorDecisionMode.Accept);
  });

  it("lets the mentor accept without a time once none can be picked", () => {
    mockDashboard({
      decision: decisionState(request(), {
        slotOptions: slotOptions.filter((option) => !option.available),
        canAccept: true,
      }),
    });
    renderWithQueryClient(<MentorDashboardView />);

    expect(
      screen.getByText(
        "Bu saatlerden seçilebilecek kalmadı. Kabul edersen görüşmeyi sonra planlarsınız; istersen başka saat öner.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Görüşmeyi kabul et" }),
    ).toBeEnabled();
  });

  it("shows why an accept was refused", () => {
    mockDashboard({
      decision: decisionState(request(), {
        actionError: "Seçtiğin saat geçti. Başka bir saat seç.",
      }),
    });
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Seçtiğin saat geçti. Başka bir saat seç.",
    );
  });

  it("links 'Başka saat öner' to the request's propose form", () => {
    mockDashboard({ decision: decisionState(request(), { slotOptions }) });
    renderWithQueryClient(<MentorDashboardView />);

    expect(
      screen.getByRole("link", { name: "Başka saat öner" }),
    ).toHaveAttribute("href", "/mentorships/requests/request-1?review=propose");
  });

  it("declines the selected request", async () => {
    const user = userEvent.setup();
    mockDashboard({ decision: decisionState(request()) });
    renderWithQueryClient(<MentorDashboardView />);

    await user.click(screen.getByRole("button", { name: "Reddet" }));

    expect(submitDecision).toHaveBeenCalledWith(MentorDecisionMode.Decline);
  });

  it("keeps the drawer open when the decision fails", async () => {
    const user = userEvent.setup();
    submitDecision.mockResolvedValue(false);
    mockDashboard({ decision: decisionState(request()) });
    renderWithQueryClient(<MentorDashboardView />);

    await user.click(
      screen.getByRole("button", { name: "Görüşmeyi kabul et" }),
    );

    expect(closeDecision).not.toHaveBeenCalled();
  });

  it("lists the mentor's open action items", () => {
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getByText("Revize prototip")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tümü (2)" })).toBeInTheDocument();
  });

  it("gives each waiting row its own action, and flags the late one", () => {
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getByRole("link", { name: "Değerlendir" })).toHaveAttribute(
      "href",
      "/mentor-dashboard/calendar",
    );
    expect(screen.getByRole("link", { name: "Hatırlat" })).toHaveAttribute(
      "href",
      "/mentorships",
    );
    // Late is a warning, so it keeps the amber other warnings use instead of the mentor blue.
    expect(screen.getByText("Gecikti")).toHaveClass("text-[#a65a15]");
  });

  it("notes when nothing is waiting for the mentor", () => {
    mockDashboard({ todayActions: [] });
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getByText("Bekleyen bir iş yok.")).toBeInTheDocument();
  });

  it("lists meetings that still need a write-up", () => {
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getByText("Değerlendirme bekliyor")).toBeInTheDocument();
    expect(screen.getAllByText(/UX Flow Review/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("link", { name: "Değerlendirmeyi tamamla" }),
    ).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/mentor-dashboard\/meetings\/.+\/evaluation$/),
    );
  });

  it("notes when no meeting awaits review", () => {
    mockDashboard({ awaitingReview: [] });
    renderWithQueryClient(<MentorDashboardView />);

    expect(
      screen.getByText("Değerlendirme bekleyen görüşme yok."),
    ).toBeInTheDocument();
  });

  it("notes when the mentor has no active mentorship", () => {
    mockDashboard({ mentorships: [] });
    renderWithQueryClient(<MentorDashboardView />);

    expect(screen.getByText("Aktif mentorluk yok.")).toBeInTheDocument();
  });

  it("keeps the quick actions linked to existing mentor routes", () => {
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    expect(
      screen.getByRole("link", { name: /Toplantı planla.*Mentee/s }),
    ).toHaveAttribute("href", "/mentor-dashboard/calendar");
    expect(
      screen.getByRole("link", { name: /Mesaj gönder.*Aktif/s }),
    ).toHaveAttribute("href", "/mentor-dashboard/messages");
  });

  it("expands and collapses the startup progress card", async () => {
    const user = userEvent.setup();
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    const toggle = screen.getByRole("button", { name: /Atlas AI/s });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("2/5")).toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Atanan işler")).toBeInTheDocument();
    expect(screen.getByText("Kullanıcı testi")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Assign task to Atlas AI" }),
    ).toHaveAttribute("data-request-id", "request-2");
    expect(screen.getByText("Dosyalar")).toBeInTheDocument();
    expect(screen.getByText("Mentorluk ilerlemesi")).toBeInTheDocument();

    await user.click(toggle);
    expect(screen.queryByText("Atanan işler")).not.toBeInTheDocument();
  });

  it("puts meeting proposals under the next meeting banner", () => {
    mockDashboard();
    renderWithQueryClient(<MentorDashboardView />);

    const banner = screen.getByRole("region", { name: "Sıradaki görüşme" });
    const proposals = screen.getByRole("region", { name: "Görüşme önerileri" });
    expect(
      banner.compareDocumentPosition(proposals) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows the next meeting banner with its link and transcript choice", async () => {
    const user = userEvent.setup();
    mockDashboard({
      nextMeeting: meeting({ meetLink: "https://meet.example/abc" }),
    });
    renderWithQueryClient(<MentorDashboardView />);

    const banner = within(
      screen.getByRole("region", { name: "Sıradaki görüşme" }),
    );
    expect(banner.getByLabelText("Görüşme linki")).toHaveValue(
      "https://meet.example/abc",
    );
    expect(
      banner.getByRole("link", { name: "Görüşmeye katıl" }),
    ).toHaveAttribute("href", "https://meet.example/abc");
    expect(banner.getByLabelText("Transkript gönderilsin")).not.toBeChecked();
    await user.click(banner.getByLabelText("Transkript gönderilsin"));
  });

  it("leaves the banner out when no meeting is coming up", () => {
    mockDashboard({ upcomingMeetings: [] });
    renderWithQueryClient(<MentorDashboardView />);

    expect(
      screen.queryByRole("region", { name: "Sıradaki görüşme" }),
    ).not.toBeInTheDocument();
  });
});
