import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import MentorCalendarPage from "@/app/mentor-dashboard/calendar/page";
import { useMentorCalendar } from "@/hooks/use-mentor-calendar";
import {
  MeetingStatus,
  type CreateMeetingBatch,
  type MeetingItem,
} from "@/interfaces/meeting";
import { Weekday } from "@/interfaces/mentor";
import { CalendarFilter } from "@/lib/calendar";
import { weeklyAvailabilityRows } from "@/lib/mentor-profile-overview";
import tr from "@/messages/tr.json";
import { program } from "@test/fixtures/program";
import { demoDay, lessonSession } from "@test/fixtures/program-calendar";
import { InLocale } from "@test/test-utils";

vi.mock(
  "@/hooks/use-recording-consent",
  () => import("@test/mocks/recording-consent"),
);
vi.mock("@/components/reschedule-meeting-button", () => ({
  RescheduleMeetingButton: () => <button type="button">Yeni saat öner</button>,
}));

vi.mock("@/components/meeting-bot-button", () => ({
  MeetingBotButton: ({ meeting }: { meeting: { id: string } }) => (
    <button type="button" data-meeting-id={meeting.id}>
      Kayıt botu ekle
    </button>
  ),
}));

vi.mock("@/components/hoc/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => ({
    userId: "mentor-1",
    fullName: "Leyla Aksoy",
    role: "MENTOR",
  }),
}));

vi.mock("@/components/mentor-dashboard/create-meeting-dialog", () => ({
  CreateMeetingDialog: ({
    onSubmit,
    durationMinutes,
  }: {
    onSubmit: (batch: CreateMeetingBatch) => void;
    durationMinutes: number;
  }) => (
    <div data-testid="create-meeting-dialog">
      <p>{`Süre ${durationMinutes}`}</p>
      <button
        type="button"
        onClick={() => {
          onSubmit(newMeeting());
        }}
      >
        Gönder
      </button>
      <button
        type="button"
        onClick={() => {
          onSubmit({ ...newMeeting(), meetLink: OWN_LINK });
        }}
      >
        Kendi linkimle gönder
      </button>
    </div>
  ),
}));

vi.mock("@/components/mentor-dashboard/cancel-meeting-confirm", () => ({
  CancelMeetingConfirm: ({ onCancelled }: { onCancelled: () => void }) => (
    <button type="button" onClick={onCancelled}>
      İptal onayla
    </button>
  ),
}));
vi.mock("@/components/mentor-dashboard/regular-mentorship-week-checks", () => ({
  RegularMentorshipWeekChecksPanel: () => (
    <div data-testid="regular-week-checks" />
  ),
}));

vi.mock("@/hooks/use-mentor-calendar", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/hooks/use-mentor-calendar")>();
  return { ...actual, useMentorCalendar: vi.fn() };
});

const OWN_LINK = "https://meet.google.com/abc-defg-hij";

function newMeeting(): CreateMeetingBatch {
  return {
    scheduledAt: "2026-09-18T11:00:00.000Z",
    durationMinutes: 45,
    agenda: "Ürün",
    transcribeRequested: false,
    recipients: [{ mentorshipRequestId: "r1", organizationId: "org-1" }],
  };
}

const WEEK = [14, 15, 16, 17, 18].map((d) => new Date(`2026-09-${d}T00:00:00`));

function meeting(overrides: Partial<MeetingItem> = {}): MeetingItem {
  return {
    id: "meeting-1",
    organizationId: "org-1",
    organizationName: "Döngü",
    scheduledAt: "2026-09-14T14:00:00",
    durationMinutes: 45,
    agenda: "UX Research Review",
    status: MeetingStatus.Scheduled,
    meetLink: "https://meet.example/abc",
    ...overrides,
  };
}

type MentorCalendar = ReturnType<typeof useMentorCalendar>;

const setFilter = vi.fn<MentorCalendar["setFilter"]>();
const nextWeek = vi.fn<MentorCalendar["nextWeek"]>();
const previousWeek = vi.fn<MentorCalendar["previousWeek"]>();
const thisWeek = vi.fn<MentorCalendar["thisWeek"]>();
const canCancel = vi.fn<MentorCalendar["canCancel"]>(() => true);
const newMeetingDuration = vi.fn<MentorCalendar["newMeetingDuration"]>(
  (slotMinutes) => slotMinutes ?? 30,
);

/** The week of 14–18 September as useMentorCalendar shows it; availability rows follow the rules. */
function mockCalendar(overrides: Partial<MentorCalendar> = {}) {
  const rules = overrides.rules ?? [
    {
      id: "rule-1",
      dayOfWeek: Weekday.Monday,
      startTime: "09:00:00",
      endTime: "12:00:00",
      slotMinutes: 60,
    },
  ];
  const value: MentorCalendar = {
    availabilityRows: weeklyAvailabilityRows(rules, {
      weekday: (day) => tr.options.weekday[day],
      otherDays: "Diğer günler",
      closed: "Kapalı",
    }),
    days: WEEK,
    weekStart: new Date("2026-09-14T00:00:00"),
    meetings: [meeting()],
    slots: [
      {
        id: "slot-1",
        startsAt: "2026-09-15T11:00:00",
        durationMinutes: 60,
        booked: false,
      },
    ],
    upcomingSlots: [],
    rules,
    weekExceptionLabels: [],
    programs: [program({ id: "p1", name: "METU Stars 2026" })],
    programEventsByWeekday: WEEK.map(() => []),
    programEventCount: 0,
    programLoadFailed: false,
    mentorships: [],
    regularMentorships: [],
    freeSlotCount: 3,
    filter: CalendarFilter.All,
    setFilter,
    isLoading: false,
    isSavingMeeting: false,
    meetingError: null,
    isSavingRule: false,
    ruleError: null,
    nextWeek,
    previousWeek,
    thisWeek,
    canCancel,
    latestMeeting: (item) => item,
    newMeetingDuration,
    addMeetings: vi.fn<MentorCalendar["addMeetings"]>(),
    inviteGuest: vi.fn<MentorCalendar["inviteGuest"]>(),
    addRule: vi.fn<MentorCalendar["addRule"]>(),
    removeRule: vi.fn<MentorCalendar["removeRule"]>(),
    ...overrides,
  };
  vi.mocked(useMentorCalendar).mockReturnValue(value);
  return value;
}

function grid() {
  return screen
    .getByRole("heading", { name: /^14\s–\s18 Eylül$/ })
    .closest("section")!;
}

describe("MentorCalendarPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reads in English", () => {
    mockCalendar();
    render(
      <InLocale locale="en">
        <MentorCalendarPage />
      </InLocale>,
    );

    expect(
      screen.getByRole("heading", { name: "Calendar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("This week 1 meeting · 1 program · 3 free slots"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /^September 14\s–\s18$/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Availability" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Mon")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Next meetings" }),
    ).toBeInTheDocument();
  });

  it("summarises the week from real counts", () => {
    mockCalendar();
    render(<MentorCalendarPage />);

    expect(screen.getByRole("heading", { name: "Takvim" })).toBeInTheDocument();
    expect(
      screen.getByText("Bu hafta 1 görüşme · 1 program · 3 boş slot"),
    ).toBeInTheDocument();
  });

  it("labels the browsed week and its days", () => {
    mockCalendar();
    render(<MentorCalendarPage />);

    const week = grid();
    expect(within(week).getByText("Pzt")).toBeInTheDocument();
    expect(within(week).getByText("Cum")).toBeInTheDocument();
    expect(within(week).getByText("14")).toBeInTheDocument();
  });

  it("places a booked meeting in its hour cell", () => {
    mockCalendar();
    render(<MentorCalendarPage />);

    expect(
      within(grid()).getByRole("button", { name: /Döngü/ }),
    ).toBeInTheDocument();
  });

  it("shows an availability slot with its duration", () => {
    mockCalendar();
    render(<MentorCalendarPage />);

    const week = grid();
    expect(within(week).getByText("Müsait")).toBeInTheDocument();
    expect(within(week).getByText("60 dk")).toBeInTheDocument();
  });

  it("reports loading while the calendar queries run", () => {
    mockCalendar({ isLoading: true });
    render(<MentorCalendarPage />);

    expect(screen.getByText("Yükleniyor...")).toBeInTheDocument();
  });

  it("offers every calendar filter and forwards the choice", async () => {
    const user = userEvent.setup();
    mockCalendar();
    render(<MentorCalendarPage />);

    for (const name of ["Tümü", "Mentorluk", "Program", "Müsaitlik"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }

    await user.click(screen.getByRole("button", { name: "Müsaitlik" }));
    expect(setFilter).toHaveBeenCalledWith(CalendarFilter.Availability);
  });

  it("lists the mentor's programmes under the Program filter", () => {
    mockCalendar({ filter: CalendarFilter.Program, meetings: [], slots: [] });
    render(<MentorCalendarPage />);

    expect(
      screen.getByText(/1 programa katılıyorsunuz: METU Stars 2026/),
    ).toBeInTheDocument();
  });

  it("shows the program's sessions in a row of their own and opens one with its speaker", async () => {
    const user = userEvent.setup();
    const lesson = lessonSession({
      startsAt: new Date(2026, 8, 14).toISOString(),
    });
    const demo = demoDay({
      startsAt: new Date(2026, 8, 16, 13, 0).toISOString(),
    });
    mockCalendar({
      programEventsByWeekday: [[lesson], [], [demo], [], []],
      programEventCount: 2,
    });
    render(<MentorCalendarPage />);

    const demoButton = within(grid()).getByRole("button", {
      name: "Özel gün: DEMO DAY detayını aç",
    });
    expect(demoButton).toHaveTextContent("DEMO DAY13:00");
    expect(
      within(grid()).getByRole("button", {
        name: "Program oturumu: Değer Önerisi ve Market Fit detayını aç",
      }),
    ).toHaveTextContent("Tüm gün");
    await user.click(
      within(grid()).getByRole("button", {
        name: "Program oturumu: Değer Önerisi ve Market Fit detayını aç",
      }),
    );

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Program oturumu")).toBeInTheDocument();
    expect(within(dialog).getByText("Konuşmacı: Sarper")).toBeInTheDocument();
    expect(within(dialog).getByText("Program: Build")).toBeInTheDocument();
  });

  it("leaves the program row out of a week without program entries", () => {
    mockCalendar();
    render(<MentorCalendarPage />);

    expect(
      within(grid()).queryByText(tr.mentorCalendar.programRow),
    ).not.toBeInTheDocument();
  });

  it("says when the program calendar could not be loaded", () => {
    mockCalendar({ programLoadFailed: true });
    render(<MentorCalendarPage />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      tr.mentorCalendar.programLoadFailed,
    );
  });

  it("browses between weeks", async () => {
    const user = userEvent.setup();
    mockCalendar();
    render(<MentorCalendarPage />);

    await user.click(screen.getByRole("button", { name: "Sonraki hafta" }));
    await user.click(screen.getByRole("button", { name: "Önceki hafta" }));
    await user.click(screen.getByRole("button", { name: "Bugün" }));

    expect(nextWeek).toHaveBeenCalled();
    expect(previousWeek).toHaveBeenCalled();
    expect(thisWeek).toHaveBeenCalled();
  });

  it("opens a meeting with its own detail", async () => {
    const user = userEvent.setup();
    mockCalendar();
    render(<MentorCalendarPage />);

    await user.click(within(grid()).getByRole("button", { name: /Döngü/ }));

    const dialog = screen.getByRole("dialog", { name: "UX Research Review" });
    expect(within(dialog).getByText("Döngü")).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: "Toplantıya katıl" }),
    ).toHaveAttribute("href", "https://meet.example/abc");
  });

  it("links a meeting marked as missed back to its evaluation, where the mark can be undone", async () => {
    const user = userEvent.setup();
    mockCalendar({
      meetings: [meeting({ noShowAt: "2026-09-14T15:00:00.000Z" })],
    });
    const { unmount } = render(<MentorCalendarPage />);

    await user.click(within(grid()).getByRole("button", { name: /Döngü/ }));

    expect(screen.getByRole("link", { name: "Değiştir" })).toHaveAttribute(
      "href",
      "/mentor-dashboard/meetings/meeting-1/evaluation",
    );
    unmount();

    mockCalendar();
    render(<MentorCalendarPage />);
    await user.click(within(grid()).getByRole("button", { name: /Döngü/ }));

    expect(
      screen.queryByRole("link", { name: "Değiştir" }),
    ).not.toBeInTheDocument();
  });

  it("says when a meeting has no notes yet", async () => {
    const user = userEvent.setup();
    const { agenda: _agenda, meetLink: _meetLink, ...withoutNotes } = meeting();
    mockCalendar({ meetings: [withoutNotes] });
    render(<MentorCalendarPage />);

    await user.click(within(grid()).getByRole("button", { name: /Döngü/ }));

    expect(
      screen.getByText("Bu görüşme için henüz not eklenmedi."),
    ).toBeInTheDocument();
    expect(screen.getByText("Toplantı bağlantısı yok")).toBeInTheDocument();
  });

  it("opens the cancel form for the opened meeting and closes once it is cancelled", async () => {
    const user = userEvent.setup();
    mockCalendar();
    render(<MentorCalendarPage />);

    await user.click(within(grid()).getByRole("button", { name: /Döngü/ }));
    expect(
      screen.queryByRole("button", { name: "İptal onayla" }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Görüşmeyi iptal et" }),
    );
    await user.click(screen.getByRole("button", { name: "İptal onayla" }));

    expect(canCancel).toHaveBeenCalledWith(
      expect.objectContaining({ id: "meeting-1" }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("offers no cancel for a meeting that has started or is no longer planned", async () => {
    const user = userEvent.setup();
    mockCalendar({ canCancel: () => false });
    render(<MentorCalendarPage />);

    await user.click(within(grid()).getByRole("button", { name: /Döngü/ }));

    expect(
      screen.queryByRole("button", { name: "Görüşmeyi iptal et" }),
    ).not.toBeInTheDocument();
  });

  it("closes the meeting detail", async () => {
    const user = userEvent.setup();
    mockCalendar();
    render(<MentorCalendarPage />);

    await user.click(within(grid()).getByRole("button", { name: /Döngü/ }));
    await user.click(screen.getByRole("button", { name: "Kapat" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lists the recurring availability rules in Turkish without seconds", () => {
    mockCalendar();
    render(<MentorCalendarPage />);

    expect(screen.getByText("Pazartesi")).toBeInTheDocument();
    expect(screen.getByText("09:00–12:00")).toBeInTheDocument();
    expect(screen.queryByText("MONDAY")).not.toBeInTheDocument();
    expect(screen.getByText("3 boş slot")).toBeInTheDocument();
  });

  it("explains a week the mentor marked as unavailable", () => {
    mockCalendar({ weekExceptionLabels: ["14–18 Eylül · İzin"] });
    render(<MentorCalendarPage />);

    expect(screen.getByText("Bu hafta müsait değilsin")).toBeInTheDocument();
    expect(screen.getByText("14–18 Eylül · İzin")).toBeInTheDocument();
  });

  it("notes when no availability rule is defined", () => {
    mockCalendar({ rules: [] });
    render(<MentorCalendarPage />);

    expect(
      screen.getByText("Tanımlı bir uygunluk kuralı yok."),
    ).toBeInTheDocument();
  });

  it("lists the week's meetings in the side panel", () => {
    mockCalendar();
    render(<MentorCalendarPage />);

    const panel = screen
      .getByRole("heading", { name: "Sıradaki görüşmeler" })
      .closest("section")!;
    expect(
      within(panel).getByRole("button", { name: /UX Research Review/ }),
    ).toBeInTheDocument();
  });

  it("notes when the week has no meetings", () => {
    mockCalendar({ meetings: [] });
    render(<MentorCalendarPage />);

    expect(
      screen.getByText("Bu hafta planlanmış görüşme yok."),
    ).toBeInTheDocument();
  });

  it("opens the create-meeting dialog", async () => {
    const user = userEvent.setup();
    mockCalendar();
    render(<MentorCalendarPage />);

    await user.click(
      screen.getByRole("button", { name: "Yeni toplantı oluştur" }),
    );

    expect(screen.getByTestId("create-meeting-dialog")).toBeInTheDocument();
  });

  it("leaves the link to Menton unless the mentor gives one", async () => {
    const user = userEvent.setup();
    const addMeetings = vi
      .fn<MentorCalendar["addMeetings"]>()
      .mockRejectedValue(new Error("stop"));
    mockCalendar({ addMeetings });
    render(<MentorCalendarPage />);

    await user.click(
      screen.getByRole("button", { name: "Yeni toplantı oluştur" }),
    );
    await user.click(screen.getByRole("button", { name: "Gönder" }));
    expect(addMeetings.mock.lastCall?.[0]).not.toHaveProperty("meetLink");

    await user.click(
      screen.getByRole("button", { name: "Kendi linkimle gönder" }),
    );
    expect(addMeetings.mock.lastCall?.[0]).toHaveProperty("meetLink", OWN_LINK);
    expect(addMeetings).toHaveBeenCalledTimes(2);
  });

  it("opens the create-meeting dialog from a free availability slot", async () => {
    const user = userEvent.setup();
    mockCalendar();
    render(<MentorCalendarPage />);

    await user.click(
      screen.getByRole("button", {
        name: /15 11:00 için toplantı oluştur/,
      }),
    );

    expect(screen.getByTestId("create-meeting-dialog")).toBeInTheDocument();
  });

  it("books a clicked slot for that slot's length", async () => {
    const user = userEvent.setup();
    mockCalendar({
      slots: [
        {
          id: "slot-1",
          startsAt: "2026-09-15T11:00:00",
          durationMinutes: 20,
          booked: false,
        },
      ],
    });
    render(<MentorCalendarPage />);

    await user.click(
      screen.getByRole("button", { name: /15 11:00 için toplantı oluştur/ }),
    );

    expect(newMeetingDuration).toHaveBeenLastCalledWith(20);
    expect(screen.getByText("Süre 20")).toBeInTheDocument();
  });

  it("books the mentor's own length when no slot was clicked", async () => {
    const user = userEvent.setup();
    mockCalendar();
    render(<MentorCalendarPage />);

    await user.click(
      screen.getByRole("button", { name: "Yeni toplantı oluştur" }),
    );

    expect(newMeetingDuration).toHaveBeenLastCalledWith(null);
    expect(screen.getByText("Süre 30")).toBeInTheDocument();
  });

  it("says an upcoming meeting's link is on its way instead of missing", async () => {
    const user = userEvent.setup();
    mockCalendar({
      meetings: [
        meeting({
          mentorId: "mentor-1",
          scheduledAt: "2099-09-14T14:00:00",
          meetLink: null,
        }),
      ],
    });
    render(<MentorCalendarPage />);

    await user.click(
      screen.getByRole("button", { name: /UX Research Review/ }),
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Google Meet bağlantısı Menton tarafından oluşturuluyor; hazır olunca burada görünür.",
    );
    expect(
      screen.queryByRole("link", { name: "Toplantıya katıl" }),
    ).not.toBeInTheDocument();
  });

  it("shows the link in the open meeting as soon as it arrives", async () => {
    const user = userEvent.setup();
    const waiting = meeting({ meetLink: null });
    const calendar = mockCalendar({ meetings: [waiting] });
    const { rerender } = render(<MentorCalendarPage />);
    await user.click(within(grid()).getByRole("button", { name: /Döngü/ }));
    expect(
      screen.queryByRole("link", { name: "Toplantıya katıl" }),
    ).not.toBeInTheDocument();

    vi.mocked(useMentorCalendar).mockReturnValue({
      ...calendar,
      latestMeeting: (item) => ({ ...item, meetLink: OWN_LINK }),
    });
    rerender(<MentorCalendarPage />);

    expect(
      screen.getByRole("link", { name: "Toplantıya katıl" }),
    ).toHaveAttribute("href", OWN_LINK);
  });
});
