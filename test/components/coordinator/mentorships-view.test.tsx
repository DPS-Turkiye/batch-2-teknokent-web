import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CoordinatorMentorshipsView } from "@/components/coordinator/mentorships-view";
import {
  CoordinatorMentorshipHealth,
  MentorshipSource,
} from "@/interfaces/coordinator-mentorship";
import { MeetingStatus } from "@/interfaces/meeting";
import { ProgramType } from "@/interfaces/program";
import {
  getCoordinatorMentorship,
  getCoordinatorMentorships,
  remindCoordinatorMentorship,
} from "@/lib/client/coordinator-mentorships";
import { getCoordinatorPrograms } from "@/lib/client/coordinator-programs";
import {
  coordinatorMentorship,
  coordinatorMentorshipDetail,
} from "@test/fixtures/coordinator-mentorships";
import { coordinatorProgram } from "@test/fixtures/coordinator-programs";
import { itemAt } from "@test/fixtures/list-assertions";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/coordinator-mentorships", () => ({
  getCoordinatorMentorships: vi.fn(),
  getCoordinatorMentorship: vi.fn(),
  remindCoordinatorMentorship: vi.fn(),
}));

vi.mock("@/lib/client/coordinator-programs", () => ({
  getCoordinatorPrograms: vi.fn(),
}));

vi.mock("@/lib/client/meeting-proposals", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/meeting-proposals")>()),
  getMentorshipMeetingProposals: vi.fn(async () => []),
}));

vi.mock("@/lib/client/coordinator-notes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/coordinator-notes")>()),
  getCoordinatorNotes: vi.fn(async () => []),
}));

const lumen = coordinatorMentorship();
const kavun = coordinatorMentorship({
  id: "mentorship-2",
  organizationName: "Kavun",
  health: CoordinatorMentorshipHealth.Healthy,
  topic: "GTM",
  daysSinceLastMeeting: 3,
  openActions: 0,
  overdueActions: 0,
});

describe("CoordinatorMentorshipsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCoordinatorPrograms).mockResolvedValue([coordinatorProgram()]);
    vi.mocked(getCoordinatorMentorships).mockResolvedValue([lumen, kavun]);
    vi.mocked(getCoordinatorMentorship).mockResolvedValue(
      coordinatorMentorshipDetail(),
    );
  });

  it("shows each mentorship's program type and narrows the list to one type", async () => {
    vi.mocked(getCoordinatorPrograms).mockResolvedValue([
      coordinatorProgram(),
      coordinatorProgram({
        id: "program-peer",
        name: "İŞKUR Akran 2026",
        type: ProgramType.PeerMentoring,
      }),
    ]);
    vi.mocked(getCoordinatorMentorships).mockResolvedValue([
      lumen,
      { ...kavun, programId: "program-peer", programName: "İŞKUR Akran 2026" },
    ]);
    const user = userEvent.setup();
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId={null} />,
    );

    expect(await screen.findByText("Ayşe Demir ↔ Kavun")).toBeInTheDocument();
    expect(
      screen.getByText("Akran Mentörlüğü", { selector: "span" }),
    ).toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Program türü" }),
      ProgramType.PeerMentoring,
    );

    expect(screen.queryByText("Ayşe Demir ↔ Lumen")).not.toBeInTheDocument();
    expect(screen.getByText("Ayşe Demir ↔ Kavun")).toBeInTheDocument();
    const program = screen.getByRole("combobox", { name: "Program:" });
    expect(
      within(program)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Tüm programlar", "İŞKUR Akran 2026"]);
  });

  it("lists the mentorships with an intervention button on the risky one", async () => {
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId={null} />,
    );

    expect(await screen.findByText("Ayşe Demir ↔ Lumen")).toBeInTheDocument();
    expect(screen.getByText("2 açık · 1 gecikmiş")).toBeInTheDocument();
    expect(screen.getByText("18 gün önce")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ayşe Demir ↔ Lumen müdahale et" }),
    ).toHaveTextContent("Müdahale");
    expect(
      screen.getByRole("button", { name: "Ayşe Demir ↔ Kavun incele" }),
    ).toHaveTextContent("İncele");
    expect(
      screen.getAllByRole("link", { name: "Ayşe Demir profilini aç" })[0],
    ).toHaveAttribute("href", "/coordinator/people/mentor-1");
  });

  it("shows each mentorship's task completion in the row and in the drawer", async () => {
    vi.mocked(getCoordinatorMentorships).mockResolvedValue([
      lumen,
      { ...kavun, tasks: { total: 0, completed: 0, percent: null } },
    ]);
    const user = userEvent.setup();
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId="mentorship-1" />,
    );

    // Kavun has no task yet, so only Lumen's row names a rate.
    const rates = await screen.findAllByText(/^Mentor görevleri:/);
    expect(rates.map((rate) => rate.textContent)).toEqual([
      "Mentor görevleri: %60",
    ]);
    await user.click(await screen.findByRole("tab", { name: /İlerleme/ }));
    expect(screen.getByText("3 / 5 tamamlandı · %60")).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", { name: "Mentorun verdiği görevler" }),
    ).toHaveAttribute("aria-valuenow", "60");
  });

  it("lists a team working through an accepted request without a drawer to open", async () => {
    vi.mocked(getCoordinatorMentorships).mockResolvedValue([
      lumen,
      coordinatorMentorship({
        id: null,
        source: MentorshipSource.AcceptedRequest,
        requestId: "request-1",
        mentorName: "Nihan Öztürk",
        organizationName: "Channel Wise",
        health: CoordinatorMentorshipHealth.Healthy,
      }),
    ]);
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId={null} />,
    );

    expect(
      await screen.findByText("Nihan Öztürk ↔ Channel Wise"),
    ).toBeInTheDocument();
    expect(screen.getByText("Kabul edilen talep")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Nihan Öztürk ↔ Channel Wise/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ayşe Demir ↔ Lumen müdahale et" }),
    ).toBeInTheDocument();
  });

  it("reads in English, drawer included", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <InLocale locale="en">
        <CoordinatorMentorshipsView initialSelectedId={null} />
      </InLocale>,
    );

    expect(await screen.findByText("2 open · 1 overdue")).toBeInTheDocument();
    expect(screen.getByText("18 days ago")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Needs intervention 1" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Open actions")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Intervene: Ayşe Demir ↔ Lumen" }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Mentorship details",
    });
    expect(
      await within(dialog).findByText(
        "No meeting for 18 days · next not scheduled",
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getAllByRole("button", { name: "Remind both sides" })
        .length,
    ).toBeGreaterThan(0);
    expect(
      within(dialog).getByRole("tab", { name: "Summary" }),
    ).toBeInTheDocument();
  });

  it("narrows to the mentorships that need an intervention", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId={null} />,
    );

    await user.click(
      await screen.findByRole("button", { name: "Müdahale gerekli 1" }),
    );

    expect(screen.getByText("Ayşe Demir ↔ Lumen")).toBeInTheDocument();
    expect(screen.queryByText("Ayşe Demir ↔ Kavun")).not.toBeInTheDocument();
  });

  it("reloads for the chosen program", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId={null} />,
    );
    await screen.findByText("Ayşe Demir ↔ Lumen");

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Program:" }),
      "program-1",
    );

    expect(getCoordinatorMentorships).toHaveBeenLastCalledWith("program-1");
  });

  it("opens the drawer and reminds both sides", async () => {
    vi.mocked(remindCoordinatorMentorship).mockResolvedValue();
    const user = userEvent.setup();
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId={null} />,
    );

    await user.click(
      await screen.findByRole("button", {
        name: "Ayşe Demir ↔ Lumen müdahale et",
      }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Mentorluk detayı",
    });
    expect(
      await within(dialog).findByText(
        "18 gündür görüşme yok · sıradaki planlanmadı",
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("7 / 12 görev tamamlandı · %58"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: "Mesaj gönder" }),
    ).toHaveAttribute(
      "href",
      "/coordinator/messages?program=program-1&mentor=mentor-1",
    );

    await user.click(
      itemAt(
        within(dialog).getAllByRole("button", { name: "İki tarafa hatırlat" }),
        0,
      ),
    );

    expect(remindCoordinatorMentorship).toHaveBeenCalledWith("mentorship-1");
    expect(
      await within(dialog).findAllByText("Hatırlatma gönderildi"),
    ).not.toHaveLength(0);
  });

  it("opens straight into the drawer from a deep link and closes on Escape", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId="mentorship-1" />,
    );

    expect(
      await screen.findByRole("dialog", { name: "Mentorluk detayı" }),
    ).toBeInTheDocument();
    expect(getCoordinatorMentorship).toHaveBeenCalledWith("mentorship-1");

    await user.click(await screen.findByRole("tab", { name: /Görüşmeler/ }));
    expect(screen.getByText("Nakit akışı")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says beside the mentor's load that they paused new requests", async () => {
    vi.mocked(getCoordinatorMentorship).mockResolvedValue(
      coordinatorMentorshipDetail({ mentorRequestsPaused: true }),
    );
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId="mentorship-1" />,
    );

    expect(await screen.findByText("Talepleri duraklattı")).toBeInTheDocument();
  });

  it("marks a meeting the startup missed, with the mentor's note", async () => {
    vi.mocked(getCoordinatorMentorship).mockResolvedValue(
      coordinatorMentorshipDetail({
        meetings: [
          {
            id: "meeting-1",
            title: "Nakit akışı",
            scheduledAt: "2026-09-04T09:00:00Z",
            durationMinutes: 60,
            status: MeetingStatus.Completed,
            hasNotes: false,
            noShow: true,
            noShowNote: "Haber vermedi",
          },
        ],
      }),
    );
    const user = userEvent.setup();
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId="mentorship-1" />,
    );

    await user.click(await screen.findByRole("tab", { name: /Görüşmeler/ }));

    expect(screen.getByText("Girişimci katılmadı")).toBeInTheDocument();
    expect(screen.getByText("Haber vermedi")).toBeInTheDocument();
    expect(screen.queryByText("Not eksik")).not.toBeInTheDocument();
  });

  it("pages twenty rows at a time", async () => {
    vi.mocked(getCoordinatorMentorships).mockResolvedValue(
      Array.from({ length: 23 }, (_, index) =>
        coordinatorMentorship({
          id: `mentorship-${index}`,
          organizationName: `Takım ${index}`,
        }),
      ),
    );
    const user = userEvent.setup();
    renderWithQueryClient(
      <CoordinatorMentorshipsView initialSelectedId={null} />,
    );

    expect(await screen.findAllByText(/^Ayşe Demir ↔ Takım/)).toHaveLength(20);
    await user.click(screen.getByRole("button", { name: /Daha fazla yükle/ }));

    expect(screen.getAllByText(/^Ayşe Demir ↔ Takım/)).toHaveLength(23);
    expect(
      screen.queryByRole("button", { name: /Daha fazla yükle/ }),
    ).not.toBeInTheDocument();
  });
  it("refetches when the page is opened again, though the app keeps data fresh for 30 seconds", async () => {
    // The app-wide client: a mentor accepting a request elsewhere must still show up on the next visit.
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const first = render(
      <CoordinatorMentorshipsView initialSelectedId={null} />,
      { wrapper },
    );
    expect(await screen.findByText("Ayşe Demir ↔ Lumen")).toBeInTheDocument();
    first.unmount();

    render(<CoordinatorMentorshipsView initialSelectedId={null} />, {
      wrapper,
    });

    await waitFor(() =>
      expect(getCoordinatorMentorships).toHaveBeenCalledTimes(2),
    );
  });
});
