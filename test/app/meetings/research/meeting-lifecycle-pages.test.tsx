import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import MeetingFeedbackPage from "@/app/meetings/research/feedback/page";
import MeetingDetailPage from "@/app/meetings/research/page";
import MeetingSummaryPage from "@/app/meetings/research/summary/page";
import {
  useMeetingFeedback,
  useMeetingLifecycle,
  useMeetingProgramName,
} from "@/hooks/use-meeting-lifecycle";
import { MeetingStatus } from "@/interfaces/meeting";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { freezeDate, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/components/hoc/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => ({
    role: UserRole.Mentee,
    fullName: "Ece Demir",
  }),
}));

vi.mock("@/hooks/use-meeting-lifecycle", async () => {
  const actual = await vi.importActual<
    typeof import("@/hooks/use-meeting-lifecycle")
  >("@/hooks/use-meeting-lifecycle");
  return {
    ...actual,
    useMeetingLifecycle: vi.fn(),
    useMeetingFeedback: vi.fn(),
    useMeetingProgramName: vi.fn(),
  };
});

vi.mock("@/hooks/use-meetings", () => ({
  useMeetings: () => ({
    data: [],
    isLoading: false,
    error: null,
  }),
}));

vi.mock("@/hooks/use-mentorship-requests", () => ({
  useMentorshipRequest: () => ({
    data: {
      id: "req-1",
      requesterId: "u-1",
      requesterName: "Ece Demir",
      organizationId: "org-1",
      organizationName: "Nova Labs",
      mentorId: "mentor-1",
      mentorName: "Deniz Kaya",
      supportArea: "İş modeli ve strateji",
      summary: "Finansal modeli netleştiremiyoruz.",
      requesterMessage: "İlk varsayımları çıkarmak istiyoruz.",
      status: MentorshipRequestStatus.Accepted,
      mentorMessage: null,
      rejectionReason: null,
      createdAt: "2026-09-01T10:00:00.000Z",
      messages: [],
      recommendationSnapshot: {
        matchingMethod: "PROFILE",
        matchingModel: null,
        generatedAt: "2026-09-01T10:00:00.000Z",
        startupName: "Nova Labs",
        startupSector: null,
        startupStage: null,
        startupSummary: null,
        startupTechnologies: [],
      },
    },
    isLoading: false,
    error: null,
  }),
}));

const saveNotes = vi.fn();
const completeMeeting = vi.fn();
const rate = vi.fn();
const submit = vi.fn();
const toggleBenefit = vi.fn();

/** The evaluation form with every question rated and one benefit picked. */
function feedbackForm(
  overrides: Partial<ReturnType<typeof useMeetingFeedback>> = {},
): ReturnType<typeof useMeetingFeedback> {
  return {
    canSubmit: true,
    isFeedbackLoading: false,
    nextMeetingNote: "",
    rate,
    ratings: [4, 4, 5, 4],
    readOnly: false,
    selectedBenefits: new Set(["Finansal modeli anlamak"]),
    setNextMeetingNote: vi.fn(),
    submit,
    submitError: "",
    submitted: false,
    submitting: false,
    toggleBenefit,
    ...overrides,
  };
}

/** The summary and detail pages' hook with a scheduled, already started meeting. */
function lifecycle(
  overrides: Partial<ReturnType<typeof useMeetingLifecycle>> = {},
): ReturnType<typeof useMeetingLifecycle> {
  return {
    canComplete: true,
    completeMeeting,
    error: null,
    isLoading: false,
    isSaving: false,
    meeting: {
      id: "meeting-1",
      organizationId: "org-1",
      organizationName: "Nova Labs",
      mentorName: "Deniz Kaya",
      mentorshipRequestId: "req-1",
      scheduledAt: "2026-09-01T15:00:00+03:00",
      durationMinutes: 45,
      agenda: "Financial Planning & Business Model",
      notes: "Pricing varsayımları konuşuldu.",
      outcomes: "12 aylık model hazırlanacak.",
      meetLink: "https://meet.google.com/abc-defg-hij",
      status: MeetingStatus.Scheduled,
    },
    meetingHref: (path: string) => `${path}?id=meeting-1`,
    notes: "Pricing varsayımları konuşuldu.",
    outcomes: "12 aylık model hazırlanacak.",
    saveNotes,
    setNotes: vi.fn(),
    setOutcomes: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useMeetingLifecycle).mockReturnValue(lifecycle());
  vi.mocked(useMeetingFeedback).mockReturnValue(feedbackForm());
  vi.mocked(useMeetingProgramName).mockReturnValue("Growth Circuit 2026");
});

afterEach(() => {
  vi.useRealTimers();
});

describe("meeting lifecycle pages", () => {
  it("lets a participant propose a new time for a planned, upcoming meeting", async () => {
    freezeDate("2026-08-30T09:00:00");
    const user = userEvent.setup();
    renderWithQueryClient(<MeetingDetailPage />);

    await user.click(screen.getByRole("button", { name: "Yeni saat öner" }));

    expect(
      screen.getByText(/diğer taraf onaylayınca görüşme yeni saate taşınır/),
    ).toBeInTheDocument();
  });

  it("offers no new time once the meeting has passed", () => {
    freezeDate("2026-09-02T09:00:00");
    renderWithQueryClient(<MeetingDetailPage />);

    expect(
      screen.queryByRole("button", { name: "Yeni saat öner" }),
    ).not.toBeInTheDocument();
  });

  it("shows request context and meet link on the call page", () => {
    renderWithQueryClient(<MeetingDetailPage />);

    expect(
      screen.getByText("Deniz Kaya ile Mentorluk Görüşmesi"),
    ).toBeInTheDocument();
    expect(screen.getByText("Talep özeti")).toBeInTheDocument();
    expect(screen.getByText("Nerede takıldık?")).toBeInTheDocument();
    expect(
      screen.getByText("Finansal modeli netleştiremiyoruz."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Bu görüşmeden neyle ayrılmak istiyorsun?"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("İlk varsayımları çıkarmak istiyoruz."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "https://meet.google.com/abc-defg-hij",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Görüşme özetini tamamla"),
    ).not.toBeInTheDocument();
  });

  it("shows meet link placeholder when missing", () => {
    vi.mocked(useMeetingLifecycle).mockReturnValue({
      canComplete: true,
      completeMeeting,
      error: null,
      isLoading: false,
      isSaving: false,
      meeting: {
        id: "meeting-1",
        organizationId: "org-1",
        mentorName: "Deniz Kaya",
        mentorshipRequestId: "req-1",
        scheduledAt: "2026-09-01T15:00:00+03:00",
        durationMinutes: 45,
        status: MeetingStatus.Scheduled,
      },
      meetingHref: (path: string) => `${path}?id=meeting-1`,
      notes: "",
      outcomes: "",
      saveNotes,
      setNotes: vi.fn(),
      setOutcomes: vi.fn(),
    });

    renderWithQueryClient(<MeetingDetailPage />);

    expect(screen.getByText("Meet linki henüz koyulmadı")).toBeInTheDocument();
  });

  it("shows persisted notes and completes the meeting", async () => {
    const user = userEvent.setup();
    render(<MeetingSummaryPage />);

    expect(
      screen.getByText("Pricing varsayımları konuşuldu."),
    ).toBeInTheDocument();

    await user.click(screen.getByText("Görüşmeyi tamamla"));
    expect(completeMeeting).toHaveBeenCalledOnce();
  });

  it("keeps the complete button off with a hint until the meeting starts", async () => {
    const user = userEvent.setup();
    vi.mocked(useMeetingLifecycle).mockReturnValue(
      lifecycle({ canComplete: false }),
    );
    render(<MeetingSummaryPage />);

    const button = screen.getByRole("button", { name: /Görüşmeyi tamamla/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(
      "Görüşme başladıktan sonra tamamlayabilirsin.",
    );
    await user.click(button);
    expect(completeMeeting).not.toHaveBeenCalled();
  });

  it("shows an empty state instead of demo data when no meeting exists", () => {
    vi.mocked(useMeetingLifecycle).mockReturnValue({
      canComplete: true,
      completeMeeting,
      error: null,
      isLoading: false,
      isSaving: false,
      meeting: null,
      meetingHref: (path: string) => path,
      notes: "",
      outcomes: "",
      saveNotes,
      setNotes: vi.fn(),
      setOutcomes: vi.fn(),
    });

    renderWithQueryClient(<MeetingDetailPage />);

    expect(
      screen.getByText("Görüntülenecek toplantı bulunamadı."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Çağrı Yılmaz/)).not.toBeInTheDocument();
  });

  it("loads the evaluation for the meeting the page resolved", () => {
    render(<MeetingFeedbackPage />);

    expect(useMeetingFeedback).toHaveBeenCalledWith("meeting-1");
  });

  it("names the program the evaluated meeting belongs to", () => {
    render(<MeetingFeedbackPage />);

    expect(useMeetingProgramName).toHaveBeenCalledWith(
      expect.objectContaining({ id: "meeting-1" }),
    );
    expect(screen.getByText("Program:")).toBeInTheDocument();
    expect(screen.getByText("Growth Circuit 2026")).toBeInTheDocument();
  });

  it("captures a feedback rating and submits the evaluation", async () => {
    const user = userEvent.setup();
    render(<MeetingFeedbackPage />);

    expect(
      screen.getByText("Bu görüşme sana ne kadar yardımcı oldu?"),
    ).toBeInTheDocument();

    const rating = screen.getByRole("button", {
      name: /Görüşme sonunda bir sonraki adımlarım.*5/i,
    });
    await user.click(rating);
    expect(rate).toHaveBeenCalledWith(0, 5);

    await user.click(screen.getByText("Değerlendirmeyi gönder"));
    expect(submit).toHaveBeenCalledOnce();
  });

  it("will not submit an evaluation until every question is rated", async () => {
    vi.mocked(useMeetingFeedback).mockReturnValue(
      feedbackForm({
        canSubmit: false,
        ratings: [4, 0, 0, 0],
        selectedBenefits: new Set<string>(),
      }),
    );
    const user = userEvent.setup();
    render(<MeetingFeedbackPage />);

    await user.click(screen.getByText("Değerlendirmeyi gönder"));
    expect(submit).not.toHaveBeenCalled();
  });
});
