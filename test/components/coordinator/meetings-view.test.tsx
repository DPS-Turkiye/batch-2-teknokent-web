import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CoordinatorMeetingsView } from "@/components/coordinator/meetings-view";
import {
  MeetingCadence,
  MeetingListStatus,
} from "@/interfaces/coordinator-meetings";
import { MeetingFeedbackSide } from "@/interfaces/program-report";
import {
  downloadCoordinatorMeetings,
  getCoordinatorMeeting,
  getCoordinatorMeetings,
} from "@/lib/client/coordinator-meetings";
import { EMPTY_MEETING_FILTERS } from "@/lib/coordinator-meetings";
import { useToastStore } from "@/stores/toast-store";
import { MentorMeetingMode } from "@/types/mentor-request";
import {
  meetingDetail,
  meetingList,
  meetingRow,
} from "@test/fixtures/coordinator-meetings";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/coordinator-meetings", () => ({
  getCoordinatorMeetings: vi.fn(),
  getCoordinatorMeeting: vi.fn(),
  downloadCoordinatorMeetings: vi.fn(),
}));

describe("CoordinatorMeetingsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCoordinatorMeetings).mockResolvedValue(
      meetingList({
        meetings: {
          content: [
            meetingRow(),
            meetingRow({
              id: "meeting-2",
              scheduledAt: "2026-11-20T11:00:00Z",
              durationMinutes: 60,
              programName: "GC 2026",
              mentorId: null,
              mentorName: null,
              organizationName: "Vega",
              topic: null,
              mode: MentorMeetingMode.InPerson,
              cadence: MeetingCadence.Regular,
              status: MeetingListStatus.Cancelled,
            }),
          ],
          page: 0,
          size: 25,
          totalElements: 2,
          totalPages: 1,
        },
      }),
    );
    vi.mocked(getCoordinatorMeeting).mockResolvedValue(meetingDetail());
  });

  it("downloads the list and shows why when it cannot", async () => {
    const user = userEvent.setup();
    vi.mocked(downloadCoordinatorMeetings).mockRejectedValueOnce(
      new Error("Sunucuya ulaşılamadı."),
    );
    renderWithQueryClient(<CoordinatorMeetingsView />);
    const button = screen.getByRole("button", { name: "Excel (.xlsx) indir" });
    expect(button).toBeDisabled();
    await screen.findByText("Nova Robotics");

    await user.click(button);

    expect(downloadCoordinatorMeetings).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(
        useToastStore.getState().toasts.map((toast) => toast.message),
      ).toContain("Sunucuya ulaşılamadı."),
    );
  });

  it("cannot download an empty list", async () => {
    vi.mocked(getCoordinatorMeetings).mockResolvedValue(
      meetingList({
        meetings: {
          content: [],
          page: 0,
          size: 25,
          totalElements: 0,
          totalPages: 0,
        },
      }),
    );
    renderWithQueryClient(<CoordinatorMeetingsView />);

    await screen.findByText("Bu filtrelere uyan görüşme yok.");
    expect(
      screen.getByRole("button", { name: "Excel (.xlsx) indir" }),
    ).toBeDisabled();
  });

  it("lists every meeting with its program, people, topic, type, length and status", async () => {
    renderWithQueryClient(<CoordinatorMeetingsView />);

    const nova = (await screen.findByText("Nova Robotics")).closest("tr");
    const vega = screen.getByText("Vega").closest("tr");
    expect(nova).not.toBeNull();
    expect(vega).not.toBeNull();
    const novaRow = within(nova as HTMLElement);
    expect(novaRow.getByText("Build 2026")).toBeInTheDocument();
    expect(novaRow.getByText("Ayşe Demir")).toBeInTheDocument();
    expect(novaRow.getByText("Finansal model")).toBeInTheDocument();
    expect(novaRow.getByText("Online · Tek görüşme")).toBeInTheDocument();
    expect(novaRow.getByText("45 dk")).toBeInTheDocument();
    expect(novaRow.getByText("Gerçekleşti")).toBeInTheDocument();
    const vegaRow = within(vega as HTMLElement);
    expect(vegaRow.getByText("Atanmadı")).toBeInTheDocument();
    expect(vegaRow.getByText("Belirtilmedi")).toBeInTheDocument();
    expect(vegaRow.getByText("Yüz yüze · Düzenli")).toBeInTheDocument();
    expect(vegaRow.getByText("İptal edildi")).toBeInTheDocument();
    expect(screen.getByText("2 görüşme")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Görüşmeler" })).toBeVisible();
  });

  it("offers the programs, mentors and statuses with their counts as filters and sends the choice", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorMeetingsView />);
    await screen.findByText("Nova Robotics");

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Durum" }),
      "Planlandı (3)",
    );
    await waitFor(() =>
      expect(getCoordinatorMeetings).toHaveBeenLastCalledWith({
        ...EMPTY_MEETING_FILTERS,
        status: MeetingListStatus.Planned,
      }),
    );
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Mentör" }),
      "Onur Kaya",
    );
    await waitFor(() =>
      expect(getCoordinatorMeetings).toHaveBeenLastCalledWith({
        ...EMPTY_MEETING_FILTERS,
        mentorId: "mentor-2",
        status: MeetingListStatus.Planned,
      }),
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Program" }),
      "GC 2026",
    );

    expect(getCoordinatorMeetings).toHaveBeenLastCalledWith({
      ...EMPTY_MEETING_FILTERS,
      programId: "program-2",
      status: MeetingListStatus.Planned,
    });
  });

  it("warns and stops asking when the range ends before it starts", async () => {
    renderWithQueryClient(<CoordinatorMeetingsView />);
    await screen.findByText("Nova Robotics");
    vi.mocked(getCoordinatorMeetings).mockClear();

    fireEvent.change(screen.getByLabelText("Bitiş"), {
      target: { value: "2026-10-01" },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "bitiş başlangıçtan önce olamaz",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(getCoordinatorMeetings).not.toHaveBeenCalledWith(
      expect.objectContaining({ to: "2026-10-01" }),
    );
  });

  it("says so when nothing matches", async () => {
    vi.mocked(getCoordinatorMeetings).mockResolvedValue(
      meetingList({
        meetings: {
          content: [],
          page: 0,
          size: 25,
          totalElements: 0,
          totalPages: 0,
        },
      }),
    );
    renderWithQueryClient(<CoordinatorMeetingsView />);

    expect(
      await screen.findByText("Bu filtrelere uyan görüşme yok."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/görüşme$/)).not.toBeInTheDocument();
  });

  it("says it is loading, then shows a failed list's error", async () => {
    vi.mocked(getCoordinatorMeetings).mockRejectedValue(
      new Error("Görüşmeler alınamadı"),
    );
    renderWithQueryClient(<CoordinatorMeetingsView />);

    expect(screen.getByText("Yükleniyor…")).toBeInTheDocument();
    expect(await screen.findByText("Görüşmeler alınamadı")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("names the table and its columns", async () => {
    renderWithQueryClient(<CoordinatorMeetingsView />);

    const table = await screen.findByRole("table", {
      name: "Görüşme listesi",
    });
    expect(
      within(table).getByRole("columnheader", { name: "Mentör" }),
    ).toHaveAttribute("scope", "col");
    expect(table.closest("[aria-busy]")).toHaveAttribute("aria-busy", "false");
  });

  it("asks for the next page with the backend's zero-based number", async () => {
    vi.mocked(getCoordinatorMeetings).mockResolvedValue(
      meetingList({
        meetings: {
          content: [meetingRow()],
          page: 0,
          size: 25,
          totalElements: 30,
          totalPages: 2,
        },
      }),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorMeetingsView />);
    await screen.findByText("Nova Robotics");

    await user.click(screen.getByRole("button", { name: "Sonraki" }));

    expect(getCoordinatorMeetings).toHaveBeenLastCalledWith({
      ...EMPTY_MEETING_FILTERS,
      page: 1,
    });
  });

  it("clears every filter with the reset button", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorMeetingsView />);
    await screen.findByText("Nova Robotics");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Program" }),
      "GC 2026",
    );

    await user.click(
      screen.getByRole("button", { name: "Filtreleri temizle" }),
    );

    expect(screen.getByRole("combobox", { name: "Program" })).toHaveValue("");
    expect(getCoordinatorMeetings).toHaveBeenLastCalledWith(
      EMPTY_MEETING_FILTERS,
    );
  });

  it("opens a meeting's facts, goal and scores, and nothing private", async () => {
    vi.mocked(getCoordinatorMeeting).mockResolvedValue(
      meetingDetail({
        ratings: [
          {
            side: MeetingFeedbackSide.Mentee,
            scores: [5],
            submittedAt: "2026-11-10T09:00:00Z",
          },
        ],
      }),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorMeetingsView />);
    await screen.findByText("Nova Robotics");

    await user.click(
      screen.getByRole("button", { name: /Nova Robotics ile .* detayı/ }),
    );

    const dialog = await screen.findByRole("dialog", {
      name: "Görüşme detayı",
    });
    expect(getCoordinatorMeeting).toHaveBeenCalledWith("meeting-1");
    expect(
      await within(dialog).findByText("Yatırımcı sunumu hazır olsun"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Zeynep Kaya")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Takım")).toHaveLength(2);
    expect(within(dialog).getByText("5/5")).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        "Notlar, transkript ve AI özetleri bu ekranda gösterilmez.",
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Kapat" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says when a meeting has no scores yet", async () => {
    vi.mocked(getCoordinatorMeeting).mockResolvedValue(
      meetingDetail({ ratings: [], goal: null, requesterName: null }),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorMeetingsView />);
    await screen.findByText("Nova Robotics");

    await user.click(
      screen.getByRole("button", { name: /Nova Robotics ile .* detayı/ }),
    );

    const dialog = await screen.findByRole("dialog", {
      name: "Görüşme detayı",
    });
    expect(
      await within(dialog).findByText("Henüz değerlendirme yok."),
    ).toBeInTheDocument();
    expect(within(dialog).getAllByText("Belirtilmedi")).toHaveLength(2);
  });

  it("shows when a meeting was marked as missed", async () => {
    vi.mocked(getCoordinatorMeeting).mockResolvedValue(
      meetingDetail({
        meeting: meetingRow({ status: MeetingListStatus.NoShow }),
        heldConfirmedAt: null,
        noShowAt: "2026-11-10T09:30:00Z",
      }),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorMeetingsView />);
    await screen.findByText("Nova Robotics");

    await user.click(
      screen.getByRole("button", { name: /Nova Robotics ile .* detayı/ }),
    );

    const dialog = await screen.findByRole("dialog", {
      name: "Görüşme detayı",
    });
    expect(
      await within(dialog).findByText("Katılım olmadı işareti"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Katılım olmadı")).toBeInTheDocument();
    expect(
      within(dialog).queryByText("Gerçekleşme onayı"),
    ).not.toBeInTheDocument();
  });

  it("shows the error when a meeting cannot be opened", async () => {
    vi.mocked(getCoordinatorMeeting).mockRejectedValue(
      new Error("Görüşme bulunamadı"),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<CoordinatorMeetingsView />);
    await screen.findByText("Nova Robotics");

    await user.click(
      screen.getByRole("button", { name: /Nova Robotics ile .* detayı/ }),
    );

    const dialog = await screen.findByRole("dialog", {
      name: "Görüşme detayı",
    });
    expect(
      await within(dialog).findByText("Görüşme bulunamadı"),
    ).toBeInTheDocument();
  });
});
