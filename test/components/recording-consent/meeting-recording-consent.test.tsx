import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MeetingRecordingConsent } from "@/components/recording-consent/meeting-recording-consent";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  RecordingConsentKind,
  RecordingConsentState,
} from "@/interfaces/recording-consent";
import {
  answerRecordingConsent,
  getRecordingConsent,
} from "@/lib/client/recording-consent";
import { useRecordingConsentStore } from "@/stores/recording-consent-store";
import { recordingConsent } from "@test/fixtures/recording-consent";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/recording-consent", () => ({
  answerRecordingConsent: vi.fn(),
  getGivenRecordingConsents: vi.fn(),
  getOpenRecordingConsents: vi.fn(),
  getRecordingConsent: vi.fn(),
}));

const MEETING: MeetingItem = {
  id: "meeting-1",
  organizationId: "org-1",
  organizationName: "Ada Robotik",
  scheduledAt: "2026-12-28T09:00:00Z",
  durationMinutes: 45,
  status: MeetingStatus.Scheduled,
  transcribeRequested: true,
};

function renderSection(meeting = MEETING) {
  return renderWithQueryClient(
    <InLocale locale="tr">
      <MeetingRecordingConsent meeting={meeting} />
    </InLocale>,
  );
}

describe("MeetingRecordingConsent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useRecordingConsentStore.getState().actions.close();
  });

  it("shows the mentor who answered what", async () => {
    vi.mocked(getRecordingConsent).mockResolvedValue(
      recordingConsent({
        guestsExpected: true,
        state: RecordingConsentState.Refused,
        people: [
          {
            userId: "u1",
            fullName: "Kurucu Bir",
            answer: RecordingConsentKind.Accepted,
            guestsExpected: true,
            answeredAt: "2026-12-25T09:00:00Z",
          },
          {
            userId: "u2",
            fullName: "Üye Bir",
            answer: RecordingConsentKind.Pending,
            guestsExpected: false,
            answeredAt: null,
          },
        ],
      }),
    );
    renderSection();

    expect(
      await screen.findByText(/^Menton hesabı olmayan biri/),
    ).toBeInTheDocument();
    expect(screen.getByText("Kurucu Bir").parentElement).toHaveTextContent(
      "Onay verdi · hesabı olmayan biri gelecek",
    );
    expect(screen.getByText("Üye Bir").parentElement).toHaveTextContent(
      "Yanıt bekleniyor",
    );
  });

  it("opens the question again to change an answer", async () => {
    vi.mocked(getRecordingConsent).mockResolvedValue(recordingConsent());
    renderSection();

    await userEvent.click(
      await screen.findByRole("button", { name: "Yanıtla ya da değiştir" }),
    );

    expect(useRecordingConsentStore.getState().asked).toMatchObject({
      joinHref: null,
      subject: { meetingId: "meeting-1", organizationName: "Ada Robotik" },
    });
  });

  it("withdraws only after the person confirmed what it does", async () => {
    vi.mocked(getRecordingConsent).mockResolvedValue(
      recordingConsent({
        myAnswer: RecordingConsentKind.Accepted,
        canAnswer: false,
        canWithdraw: true,
      }),
    );
    vi.mocked(answerRecordingConsent).mockResolvedValue(recordingConsent());
    renderSection();

    await userEvent.click(
      await screen.findByRole("button", { name: "Onayımı geri al" }),
    );
    expect(screen.getByText(/herkesten gizlenir/)).toBeInTheDocument();
    expect(answerRecordingConsent).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole("button", { name: "Evet, geri al" }),
    );

    expect(answerRecordingConsent).toHaveBeenCalledWith("meeting-1", {
      answer: RecordingConsentKind.Withdrawn,
      guestsExpected: false,
      noticeRead: false,
    });
  });

  it("shows nothing while the step is off, and does not ask about a meeting without the assistant", async () => {
    vi.mocked(getRecordingConsent).mockResolvedValue(
      recordingConsent({ required: false }),
    );
    renderSection({ ...MEETING, transcribeRequested: false });
    expect(getRecordingConsent).not.toHaveBeenCalled();

    renderSection();
    await waitFor(() => expect(getRecordingConsent).toHaveBeenCalledTimes(1));
    expect(
      screen.queryByRole("region", { name: "Toplantı asistanı onayı" }),
    ).not.toBeInTheDocument();
  });

  it("says the notes are hidden after a withdrawal, also when a guest was expected", async () => {
    vi.mocked(getRecordingConsent).mockResolvedValue(
      recordingConsent({
        state: RecordingConsentState.Withdrawn,
        guestsExpected: true,
      }),
    );
    renderSection();

    expect(
      await screen.findByText(/^Bir katılımcı onayını geri aldı\./),
    ).toBeInTheDocument();
  });

  it("opens the question with what the person had said about a guest", async () => {
    vi.mocked(getRecordingConsent).mockResolvedValue(
      recordingConsent({ myGuestsExpected: true }),
    );
    renderSection();

    await userEvent.click(
      await screen.findByRole("button", { name: "Yanıtla ya da değiştir" }),
    );

    expect(
      useRecordingConsentStore.getState().asked?.subject.guestsExpected,
    ).toBe(true);
  });
});
