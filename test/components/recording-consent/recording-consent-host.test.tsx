import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MeetingJoinLink } from "@/components/meeting-join-link";
import { RecordingConsentHost } from "@/components/recording-consent/recording-consent-host";
import {
  RecordingConsentKind,
  RecordingConsentState,
} from "@/interfaces/recording-consent";
import {
  answerRecordingConsent,
  getOpenRecordingConsents,
} from "@/lib/client/recording-consent";
import { useRecordingConsentStore } from "@/stores/recording-consent-store";
import {
  consentMeeting,
  recordingConsent,
} from "@test/fixtures/recording-consent";
import { appSession } from "@test/fixtures/session";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

const session = vi.hoisted((): { current: unknown } => ({
  current: null,
}));
vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => session.current,
}));
const path = vi.hoisted(() => ({ current: "/dashboard" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));
vi.mock("@/lib/client/recording-consent", () => ({
  answerRecordingConsent: vi.fn(),
  getGivenRecordingConsents: vi.fn(),
  getOpenRecordingConsents: vi.fn(),
  getRecordingConsent: vi.fn(),
}));

const HREF = "https://meet.google.com/abc-defg-hij";
const READ_NOTICE = "Aydınlatma metnini okudum";
const TITLE = "Toplantı asistanı görüşmeye katılsın mı?";

function renderHost(withJoinLink = false) {
  return renderWithQueryClient(
    <InLocale locale="tr">
      {withJoinLink ? (
        <MeetingJoinLink
          href={HREF}
          className=""
          meeting={{
            id: "meeting-1",
            scheduledAt: "2026-12-28T09:00:00Z",
          }}
        >
          Katıl
        </MeetingJoinLink>
      ) : null}
      <RecordingConsentHost />
    </InLocale>,
  );
}

function openQuestions(...lists: ReturnType<typeof consentMeeting>[][]) {
  const read = vi.mocked(getOpenRecordingConsents);
  read.mockReset();
  lists.slice(0, -1).forEach((list) => read.mockResolvedValueOnce(list));
  read.mockResolvedValue(lists.at(-1) ?? []);
}

describe("RecordingConsentHost", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.current = appSession();
    path.current = "/dashboard";
    useRecordingConsentStore.getState().actions.close();
    vi.mocked(answerRecordingConsent).mockResolvedValue(recordingConsent());
  });

  it("asks about the meeting, marks the text as a draft and gives yes and no the same look", async () => {
    openQuestions([consentMeeting()]);
    renderHost();

    expect(
      await screen.findByRole("dialog", { name: TITLE }),
    ).toHaveTextContent("Mentor Bir · Ada Robotik");
    expect(screen.getByText(/^TASLAK METİN/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Onay veriyorum" }).className,
    ).toBe(screen.getByRole("button", { name: "Onay vermiyorum" }).className);
  });

  it.each([
    ["Onay veriyorum", RecordingConsentKind.Accepted, true],
    ["Onay vermiyorum", RecordingConsentKind.Declined, false],
    ["Bu görüşmeye katılmayacağım", RecordingConsentKind.NotAttending, false],
  ])("stores %s and goes away", async (button, answer, noticeRead) => {
    openQuestions([consentMeeting()], []);
    renderHost();
    const tick = await screen.findByRole("checkbox", { name: READ_NOTICE });
    if (noticeRead) await userEvent.click(tick);

    await userEvent.click(await screen.findByRole("button", { name: button }));

    expect(answerRecordingConsent).toHaveBeenCalledWith("meeting-1", {
      answer,
      guestsExpected: false,
      noticeRead,
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Yanıtın kaydedildi")).toBeInTheDocument();
  });

  it("stores a yes only with the tick that the notice was read, and links to it", async () => {
    openQuestions([consentMeeting()]);
    renderHost();

    await userEvent.click(
      await screen.findByRole("button", { name: "Onay veriyorum" }),
    );

    expect(answerRecordingConsent).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Onay vermeden önce aydınlatma metnini okuduğunu işaretle.",
    );
    expect(
      screen.getByRole("link", { name: "Aydınlatma metnini aç" }),
    ).toHaveAttribute("href", "/recording-notice");

    await userEvent.click(screen.getByRole("checkbox", { name: READ_NOTICE }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Onay veriyorum" }),
    );
    expect(answerRecordingConsent).toHaveBeenCalledOnce();
  });

  it("sends along that someone without an account is coming", async () => {
    openQuestions([consentMeeting()], []);
    renderHost();

    await userEvent.click(
      await screen.findByRole("checkbox", { name: /Menton hesabı olmayan/ }),
    );
    await userEvent.click(screen.getByRole("checkbox", { name: READ_NOTICE }));
    await userEvent.click(
      screen.getByRole("button", { name: "Onay veriyorum" }),
    );

    expect(answerRecordingConsent).toHaveBeenCalledWith("meeting-1", {
      answer: RecordingConsentKind.Accepted,
      guestsExpected: true,
      noticeRead: true,
    });
  });

  it('puts off every open question with one "later", but asks about a meeting planned after that', async () => {
    const waiting = [
      consentMeeting(),
      consentMeeting({ meetingId: "meeting-2", organizationName: "Beta" }),
    ];
    openQuestions(waiting, [
      ...waiting,
      consentMeeting({ meetingId: "meeting-3", organizationName: "Gama" }),
    ]);
    const { queryClient } = renderHost();

    await userEvent.click(
      await screen.findByRole("button", { name: "Daha sonra yanıtla" }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(answerRecordingConsent).not.toHaveBeenCalled();

    await queryClient.invalidateQueries({ queryKey: ["recording-consent"] });
    expect(await screen.findByText(/Gama/)).toBeInTheDocument();
  });

  it("moves on to the next meeting after an answer", async () => {
    const beta = consentMeeting({
      meetingId: "meeting-2",
      organizationName: "Beta",
    });
    openQuestions([consentMeeting(), beta], [beta]);
    renderHost();

    await userEvent.click(
      await screen.findByRole("button", { name: "Onay vermiyorum" }),
    );

    expect(await screen.findByText(/Beta/)).toBeInTheDocument();
  });

  it("keeps the question and says why when the answer could not be stored", async () => {
    openQuestions([consentMeeting()]);
    vi.mocked(answerRecordingConsent).mockRejectedValue(
      new Error("Onay metni güncellendi."),
    );
    renderHost();

    await userEvent.click(
      await screen.findByRole("checkbox", { name: READ_NOTICE }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Onay veriyorum" }),
    );

    expect(
      await screen.findByText("Onay metni güncellendi."),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: TITLE })).toBeInTheDocument();
  });

  it("does not cover the privacy notice, which opens in a tab of its own", async () => {
    path.current = "/recording-notice";
    openQuestions([consentMeeting()]);
    const { queryClient } = renderHost();

    await waitFor(() =>
      expect(
        queryClient.getQueryData(["recording-consent", "open"]),
      ).toHaveLength(1),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("starts on the text, and Escape closes nothing but the question", async () => {
    const closeBelow = vi.fn();
    document.addEventListener("keydown", closeBelow);
    openQuestions([consentMeeting()]);
    renderHost();
    const dialog = await screen.findByRole("dialog", { name: TITLE });
    expect(dialog).toHaveFocus();
    expect(dialog).toHaveAccessibleDescription(/TASLAK METİN/);

    await userEvent.keyboard("{Escape}");

    expect(dialog).not.toBeInTheDocument();
    expect(closeBelow).not.toHaveBeenCalled();
    document.removeEventListener("keydown", closeBelow);
  });

  it("asks on a middle click too, and goes away once the person joins", async () => {
    openQuestions([
      consentMeeting({ myAnswer: RecordingConsentKind.NotAttending }),
    ]);
    const { queryClient } = renderHost(true);
    await waitFor(() =>
      expect(
        queryClient.getQueryData(["recording-consent", "open"]),
      ).toHaveLength(1),
    );

    await userEvent.pointer({
      keys: "[MouseMiddle]",
      target: screen.getByRole("link", { name: "Katıl" }),
    });
    await userEvent.click(
      await screen.findByRole("link", { name: "Yanıtlamadan görüşmeye katıl" }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks nobody who is not signed in", () => {
    session.current = null;
    openQuestions([consentMeeting()]);
    renderHost();

    expect(getOpenRecordingConsents).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks again on Join, and leads into the meeting after the answer", async () => {
    openQuestions([consentMeeting()]);
    vi.mocked(answerRecordingConsent).mockResolvedValue(
      recordingConsent({ state: RecordingConsentState.Refused }),
    );
    renderHost(true);
    await userEvent.click(
      await screen.findByRole("button", { name: "Daha sonra yanıtla" }),
    );

    await userEvent.click(screen.getByRole("link", { name: "Katıl" }));
    expect(
      screen.getByRole("link", { name: "Yanıtlamadan görüşmeye katıl" }),
    ).toHaveAttribute("href", HREF);
    await userEvent.click(
      screen.getByRole("button", { name: "Onay vermiyorum" }),
    );

    expect(
      await screen.findByText(/^Herkes onay vermedi\./),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Görüşmeye katıl" }),
    ).toHaveAttribute("href", HREF);
  });

  it("counts someone in again who said they were not coming and now joins", async () => {
    openQuestions([
      consentMeeting({ myAnswer: RecordingConsentKind.NotAttending }),
    ]);
    const { queryClient } = renderHost(true);
    await waitFor(() =>
      expect(
        queryClient.isFetching() + queryClient.getQueryCache().getAll().length,
      ).toBe(1),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: "Katıl" }));

    expect(answerRecordingConsent).toHaveBeenCalledWith("meeting-1", {
      answer: RecordingConsentKind.Pending,
      guestsExpected: false,
      noticeRead: false,
    });
    expect(
      await screen.findByRole("dialog", { name: TITLE }),
    ).toBeInTheDocument();
  });
});
