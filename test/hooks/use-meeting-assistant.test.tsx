import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAiFeatures } from "@/hooks/use-ai-features";
import { useMeetingAssistant } from "@/hooks/use-meeting-assistant";
import { BackendErrorCode } from "@/interfaces/ai-features";
import {
  MeetingStatus as CalendarStatus,
  type MeetingItem,
} from "@/interfaces/meeting";
import type { MeetingAssistantShare } from "@/interfaces/meeting-note";
import { UserRole } from "@/interfaces/session";
import {
  addMeetingBot,
  fetchTranscript,
  generateMeetingReport,
  MeetingEndedError,
  RecordingConsentMissingError,
  stopMeetingBot,
} from "@/lib/assistant";
import { ClientApiError } from "@/lib/client/api";
import {
  getAssistantShare,
  publishReportShare,
  publishTranscriptShare,
} from "@/lib/client/meeting-notes";
import { updateMeeting } from "@/lib/client/meetings";
import {
  BotStatus,
  MeetingStatus,
  type MeetingReport,
  type TranscriptSegment,
} from "@/types/assistant";
import { aiFeatures } from "@test/fixtures/ai-features";
import { menteeMeetingFixture } from "@test/fixtures/mentee-home";
import { InLocale } from "@test/test-utils";

const calendar = vi.hoisted(() => ({
  meetings: [] as MeetingItem[],
  loading: false,
  failed: false,
  refetch: vi.fn(),
}));

vi.mock("@/hooks/use-ai-features", () => ({
  useAiFeatures: vi.fn(),
  useAiFeatureRefusal: () => refused,
}));

const refused = vi.fn();
vi.mock("@/hooks/use-meetings", () => ({
  useMeetings: () => ({
    data: calendar.meetings,
    isLoading: calendar.loading,
    isSuccess: !calendar.loading && !calendar.failed,
    refetch: calendar.refetch,
  }),
}));
vi.mock("@/lib/assistant", () => ({
  MeetingEndedError: class MeetingEndedError extends Error {},
  RecordingConsentMissingError: class RecordingConsentMissingError extends Error {},
  addMeetingBot: vi.fn(),
  fetchTranscript: vi.fn(),
  generateMeetingReport: vi.fn(),
  stopMeetingBot: vi.fn(),
}));
vi.mock("@/lib/client/meeting-notes", () => ({
  getAssistantShare: vi.fn(),
  publishReportShare: vi.fn(),
  publishTranscriptShare: vi.fn(),
}));
vi.mock("@/lib/client/meetings", () => ({ updateMeeting: vi.fn() }));

const NOW = new Date("2026-09-15T10:00:00Z");
const CODE = "abc-defg-hij";
const LINK = `https://meet.google.com/${CODE}`;

function calendarMeeting(overrides: Partial<MeetingItem> = {}): MeetingItem {
  return menteeMeetingFixture({
    id: "cal-1",
    agenda: "Yatırım görüşmesi",
    meetLink: LINK,
    scheduledAt: "2026-09-15T12:00:00Z",
    durationMinutes: 60,
    status: CalendarStatus.Scheduled,
    ...overrides,
  });
}

function segment(id: string, text: string): TranscriptSegment {
  return { id, speaker: "Ayşe", text, at: "00:10" };
}

function share(
  overrides: Partial<MeetingAssistantShare> = {},
): MeetingAssistantShare {
  return {
    meetingId: "cal-1",
    transcript: null,
    transcriptPublishedAt: null,
    report: null,
    reportPublishedAt: null,
    ...overrides,
  };
}

const report: MeetingReport = {
  title: "",
  meetingDate: null,
  topic: null,
  summary: "Özet",
  topicsDiscussed: [],
  decisions: [],
  actionItems: [{ owner: null, task: "", due: null }],
  risksOrBlockers: [],
  nextSteps: [],
  model: "m",
};

/** A provider keeps the translator stable between renders, as the app's root layout does. */
function Turkish({ children }: { children: ReactNode }) {
  return <InLocale locale="tr">{children}</InLocale>;
}

function renderAssistant(meetingId?: string) {
  return renderHook(() => useMeetingAssistant(meetingId), {
    wrapper: Turkish,
  });
}

/** Lets the hook's chained promises settle under fake timers. */
async function flush(ms = 0) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

describe("useMeetingAssistant", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    calendar.meetings = [];
    calendar.loading = false;
    calendar.failed = false;
    vi.mocked(useAiFeatures).mockReturnValue(aiFeatures());
    vi.mocked(getAssistantShare).mockResolvedValue(share());
    vi.mocked(fetchTranscript).mockResolvedValue([]);
    vi.mocked(updateMeeting).mockResolvedValue(calendarMeeting());
    vi.mocked(addMeetingBot).mockResolvedValue({
      id: "bot-1",
      platform: "google_meet",
      nativeMeetingId: CODE,
      status: "joining",
      title: "Bot",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("sending the bot", () => {
    it("ignores a link that is not a URL", async () => {
      const { result } = renderAssistant();
      act(() => result.current.setMeetingUrl("toplantı linki"));

      await act(() => result.current.addBot());

      expect(addMeetingBot).not.toHaveBeenCalled();
      expect(result.current.botStatus).toBeNull();
    });

    it("adds a meeting for a link outside the calendar and opens it", async () => {
      const { result } = renderAssistant();
      act(() => result.current.setMeetingUrl(LINK));

      await act(() => result.current.addBot());

      expect(addMeetingBot).toHaveBeenCalledWith(LINK, { confirmEnded: false });
      expect(result.current.selected).toMatchObject({
        id: "bot-1",
        title: "Bot",
        status: MeetingStatus.Joining,
        when: "Şimdi",
      });
      expect(result.current.meetingUrl).toBe("");
      expect(result.current.botStatus).toBe(BotStatus.Ok);
      expect(updateMeeting).not.toHaveBeenCalled();

      await flush(4_000);
      expect(result.current.botStatus).toBeNull();
    });

    it("shows why the bot could not be sent, then clears the status", async () => {
      vi.mocked(addMeetingBot).mockRejectedValue(new Error("Bot meşgul."));
      const { result } = renderAssistant();
      act(() => result.current.setMeetingUrl(LINK));

      await act(() => result.current.addBot());

      expect(result.current.botStatus).toBe(BotStatus.Err);
      expect(result.current.botError).toBe("Bot meşgul.");
      await flush(5_000);
      expect(result.current.botStatus).toBeNull();
    });

    it("asks before sending the bot to a meeting that is over, and sends it once confirmed", async () => {
      vi.mocked(addMeetingBot).mockRejectedValueOnce(new MeetingEndedError());
      const { result } = renderAssistant();

      act(() => result.current.setMeetingUrl(LINK));
      await act(() => result.current.addBot());

      expect(result.current.endedSendPending).toBe(true);
      expect(result.current.botStatus).toBeNull();
      expect(result.current.botError).toBeNull();

      act(() => result.current.confirmEndedSend());
      await flush();

      expect(addMeetingBot).toHaveBeenLastCalledWith(LINK, {
        confirmEnded: true,
      });
      expect(result.current.endedSendPending).toBe(false);
      expect(result.current.selected?.id).toBe("bot-1");
    });

    it("sends nothing when the user does not confirm", async () => {
      vi.mocked(addMeetingBot).mockRejectedValueOnce(new MeetingEndedError());
      const { result } = renderAssistant();

      act(() => result.current.setMeetingUrl(LINK));
      await act(() => result.current.addBot());
      act(() => result.current.cancelEndedSend());

      expect(result.current.endedSendPending).toBe(false);
      expect(addMeetingBot).toHaveBeenCalledTimes(1);
      expect(result.current.meetingUrl).toBe(LINK);
    });

    it("drops the question when the user picks another meeting", async () => {
      calendar.meetings = [calendarMeeting()];
      vi.mocked(addMeetingBot).mockRejectedValueOnce(new MeetingEndedError());
      const { result } = renderAssistant();
      await flush();

      await act(() => result.current.addBot());
      expect(result.current.endedSendPending).toBe(true);
      act(() => result.current.setSelectedId("cal-1"));

      expect(result.current.endedSendPending).toBe(false);
    });

    it("drops the question once the box holds another link, so a yes never sends the old one", async () => {
      vi.mocked(addMeetingBot).mockRejectedValueOnce(new MeetingEndedError());
      const { result } = renderAssistant();

      act(() => result.current.setMeetingUrl(LINK));
      await act(() => result.current.addBot());
      expect(result.current.endedSendPending).toBe(true);
      act(() =>
        result.current.setMeetingUrl("https://meet.google.com/zzz-zzzz-zzz"),
      );

      expect(result.current.endedSendPending).toBe(false);
      act(() => result.current.confirmEndedSend());
      await flush();
      expect(addMeetingBot).toHaveBeenCalledTimes(1);
    });

    it("falls back to its own wording when the failure is not an Error", async () => {
      vi.mocked(addMeetingBot).mockRejectedValue("offline");
      const { result } = renderAssistant();
      act(() => result.current.setMeetingUrl(LINK));

      await act(() => result.current.addBot());

      expect(result.current.botError).toBe("Toplantı asistanı gönderilemedi.");
    });
  });

  describe("the meeting it opens on", () => {
    it("opens on the meeting that is on now, not an old one listed first", async () => {
      calendar.meetings = [
        calendarMeeting({ id: "old", scheduledAt: "2026-09-10T12:00:00Z" }),
        calendarMeeting({
          id: "now",
          scheduledAt: "2026-09-15T09:50:00Z",
          meetLink: "https://meet.google.com/nnn-oooo-ppp",
        }),
      ];
      const { result } = renderAssistant();
      await flush();

      expect(result.current.selected?.id).toBe("now");
      expect(result.current.meetingUrl).toBe(
        "https://meet.google.com/nnn-oooo-ppp",
      );
    });

    it("keeps the meeting it opened on when the calendar is read again later", async () => {
      calendar.meetings = [
        calendarMeeting({ id: "now", scheduledAt: "2026-09-15T09:50:00Z" }),
        calendarMeeting({ id: "next", scheduledAt: "2026-09-15T14:00:00Z" }),
      ];
      const { result, rerender } = renderAssistant();
      await flush();
      expect(result.current.selected?.id).toBe("now");

      vi.setSystemTime(new Date("2026-09-15T11:00:00Z"));
      calendar.meetings = [...calendar.meetings];
      rerender();

      expect(result.current.selected?.id).toBe("now");
    });

    it("still opens on the meeting a link asked for", async () => {
      calendar.meetings = [
        calendarMeeting({ id: "old", scheduledAt: "2026-09-10T12:00:00Z" }),
        calendarMeeting({ id: "now", scheduledAt: "2026-09-15T09:50:00Z" }),
      ];
      const { result } = renderAssistant("old");
      await flush();

      expect(result.current.selected?.id).toBe("old");
    });
  });

  describe("the link box", () => {
    const OTHER = "https://meet.google.com/zzz-zzzz-zzz";

    it("shows the selected meeting's link until the user types, then keeps their input", async () => {
      calendar.meetings = [calendarMeeting()];
      const { result } = renderAssistant();
      await flush();
      expect(result.current.meetingUrl).toBe(LINK);

      act(() => result.current.setMeetingUrl(""));
      await flush(60_000);
      expect(result.current.meetingUrl).toBe("");

      act(() => result.current.setMeetingUrl(OTHER));
      await flush(60_000);
      expect(result.current.meetingUrl).toBe(OTHER);
    });

    it("says when a pasted link is not one of the user's calendar meetings", async () => {
      calendar.meetings = [calendarMeeting()];
      const { result } = renderAssistant();
      await flush();
      expect(result.current.linkNotInCalendar).toBe(false);

      act(() => result.current.setMeetingUrl(OTHER));
      expect(result.current.linkNotInCalendar).toBe(true);

      act(() => result.current.setMeetingUrl(LINK));
      expect(result.current.linkNotInCalendar).toBe(false);
    });

    it("sends the link the user typed, not the selected meeting's", async () => {
      calendar.meetings = [calendarMeeting()];
      const { result } = renderAssistant();
      await flush();

      act(() => result.current.setMeetingUrl(OTHER));
      await act(() => result.current.addBot());

      expect(addMeetingBot).toHaveBeenCalledWith(OTHER, {
        confirmEnded: false,
      });
      expect(result.current.linkNotInCalendar).toBe(false);
      expect(result.current.meetingUrl).not.toBe(OTHER);
    });

    it("marks a calendar meeting as recorded when consent is missing, so its people get asked", async () => {
      vi.mocked(addMeetingBot).mockRejectedValue(
        new RecordingConsentMissingError(),
      );
      calendar.meetings = [
        calendarMeeting({ meetLink: LINK, transcribeRequested: false }),
      ];
      const { result } = renderAssistant();
      await flush();
      act(() => result.current.setMeetingUrl(LINK));
      await act(() => result.current.addBot());

      expect(updateMeeting).toHaveBeenCalledWith("cal-1", {
        transcribeRequested: true,
      });
      expect(result.current.botStatus).toBe(BotStatus.Err);
    });

    it("keeps the typed link when the send fails", async () => {
      vi.mocked(addMeetingBot).mockRejectedValue(new Error("Bot meşgul."));
      const { result } = renderAssistant();

      act(() => result.current.setMeetingUrl(OTHER));
      await act(() => result.current.addBot());

      expect(result.current.meetingUrl).toBe(OTHER);
    });

    it("loads the link of the meeting the user picks next", async () => {
      const SECOND = "https://meet.google.com/bbb-cccc-ddd";
      calendar.meetings = [
        calendarMeeting(),
        calendarMeeting({ id: "cal-2", meetLink: SECOND }),
      ];
      const { result } = renderAssistant();
      await flush();

      act(() => result.current.setMeetingUrl(OTHER));
      act(() => result.current.setSelectedId("cal-2"));

      expect(result.current.meetingUrl).toBe(SECOND);
    });

    it("does not warn while the calendar is still loading", async () => {
      calendar.loading = true;
      const { result } = renderAssistant();

      act(() => result.current.setMeetingUrl(OTHER));

      expect(result.current.linkNotInCalendar).toBe(false);
    });

    it("does not warn when the calendar could not be loaded", async () => {
      calendar.failed = true;
      const { result } = renderAssistant();

      act(() => result.current.setMeetingUrl(OTHER));

      expect(result.current.linkNotInCalendar).toBe(false);
    });

    it("keeps a link typed while the bot was being sent", async () => {
      const NEXT = "https://meet.google.com/ccc-dddd-eee";
      let finish: (
        value: Awaited<ReturnType<typeof addMeetingBot>>,
      ) => void = () => undefined;
      vi.mocked(addMeetingBot).mockReturnValue(
        new Promise((resolve) => {
          finish = resolve;
        }),
      );
      const { result } = renderAssistant();
      act(() => result.current.setMeetingUrl(OTHER));

      let sending: Promise<void> = Promise.resolve();
      act(() => {
        sending = result.current.addBot();
      });
      act(() => result.current.setMeetingUrl(NEXT));
      await act(async () => {
        finish({
          id: "bot-1",
          platform: "google_meet",
          nativeMeetingId: "zzz-zzzz-zzz",
          status: "joining",
          title: "Bot",
        });
        await sending;
      });

      expect(addMeetingBot).toHaveBeenCalledWith(OTHER, {
        confirmEnded: false,
      });
      expect(result.current.meetingUrl).toBe(NEXT);
    });

    it("does not warn an admin, who may send the assistant into any meeting", async () => {
      calendar.meetings = [calendarMeeting()];
      const { result } = renderHook(
        () => useMeetingAssistant(undefined, UserRole.Admin),
        { wrapper: Turkish },
      );
      await flush();

      act(() => result.current.setMeetingUrl(OTHER));

      expect(result.current.linkNotInCalendar).toBe(false);
    });
  });

  describe("sending the bot to a calendar meeting on its own", () => {
    it("sends it a minute before a transcribed meeting and marks the meeting", async () => {
      calendar.meetings = [
        calendarMeeting({
          transcribeRequested: true,
          scheduledAt: "2026-09-15T10:00:30Z",
        }),
      ];

      const { result } = renderAssistant();
      await flush();

      expect(addMeetingBot).toHaveBeenCalledWith(LINK, { confirmEnded: false });
      expect(result.current.meetingUrl).toBe(LINK);
      expect(result.current.selected?.id).toBe("cal-1");
      expect(result.current.selected?.title).toBe("Yatırım görüşmesi");
      expect(updateMeeting).toHaveBeenCalledWith("cal-1", {
        transcriptBotDispatched: true,
      });
      expect(sessionStorage.getItem("transcript-bot-sent:cal-1")).toBe("1");
    });

    it("waits until a minute before a later meeting", async () => {
      calendar.meetings = [
        calendarMeeting({
          transcribeRequested: true,
          scheduledAt: "2026-09-15T10:10:00Z",
        }),
      ];

      renderAssistant();
      await flush(8 * 60_000);
      expect(addMeetingBot).not.toHaveBeenCalled();

      await flush(60_000);
      expect(addMeetingBot).toHaveBeenCalledTimes(1);
    });

    it("does not send a second bot after the page is opened again", async () => {
      sessionStorage.setItem("transcript-bot-sent:cal-1", "1");
      calendar.meetings = [
        calendarMeeting({
          transcribeRequested: true,
          scheduledAt: "2026-09-15T10:00:30Z",
        }),
      ];

      renderAssistant();
      await flush();

      expect(addMeetingBot).not.toHaveBeenCalled();
    });

    it("forgets the attempt when the bot cannot be sent, so it can try again", async () => {
      vi.mocked(addMeetingBot).mockRejectedValue(new Error("Bot meşgul."));
      calendar.meetings = [
        calendarMeeting({
          transcribeRequested: true,
          scheduledAt: "2026-09-15T10:00:30Z",
        }),
      ];

      const { result } = renderAssistant();
      await flush();

      expect(result.current.botError).toBe("Bot meşgul.");
      expect(sessionStorage.getItem("transcript-bot-sent:cal-1")).toBeNull();
    });

    it("never asks about an ended meeting on its own send", async () => {
      vi.mocked(addMeetingBot).mockRejectedValue(new MeetingEndedError());
      calendar.meetings = [
        calendarMeeting({
          transcribeRequested: true,
          scheduledAt: "2026-09-15T10:00:30Z",
        }),
      ];

      const { result } = renderAssistant();
      await flush();

      expect(addMeetingBot).toHaveBeenCalledWith(LINK, { confirmEnded: false });
      expect(result.current.endedSendPending).toBe(false);
    });

    it("keeps the bot running when the meeting row cannot be marked", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      vi.mocked(updateMeeting).mockRejectedValue(new Error("500"));
      calendar.meetings = [
        calendarMeeting({
          transcribeRequested: true,
          scheduledAt: "2026-09-15T10:00:30Z",
        }),
      ];

      const { result } = renderAssistant();
      await flush();

      expect(result.current.botStatus).toBe(BotStatus.Ok);
      expect(consoleError).toHaveBeenCalled();
    });
  });

  describe("the transcript", () => {
    it("restores the saved transcript and report of a calendar meeting", async () => {
      calendar.meetings = [
        calendarMeeting({ status: CalendarStatus.Completed }),
      ];
      vi.mocked(getAssistantShare).mockResolvedValue(
        share({
          transcript: [{ id: "s1", speaker: "Ayşe", text: "Merhaba", at: "" }],
          report,
        }),
      );

      const { result } = renderAssistant("cal-1");
      await flush();

      expect(result.current.visibleTranscript.map(({ text }) => text)).toEqual([
        "Merhaba",
      ]);
      expect(result.current.meetingReport).toMatchObject({
        title: "Toplantı raporu",
        summary: "Özet",
        actionItems: [{ owner: null, task: "", due: null }],
      });
      expect(fetchTranscript).not.toHaveBeenCalled();
    });

    it("reads the live transcript every 5 seconds while the meeting is on", async () => {
      calendar.meetings = [
        calendarMeeting({ scheduledAt: "2026-09-15T09:30:00Z" }),
      ];
      vi.mocked(fetchTranscript).mockResolvedValue([
        { id: "", speaker: "", text: "Selam", at: "00:01" },
      ]);

      const { result, unmount } = renderAssistant();
      await flush();
      expect(result.current.selected?.status).toBe(MeetingStatus.Active);
      expect(fetchTranscript).toHaveBeenCalledWith("google_meet", CODE);
      expect(result.current.visibleTranscript).toEqual([
        { id: "00:01-Selam", speaker: "Speaker", text: "Selam", at: "00:01" },
      ]);

      const calls = vi.mocked(fetchTranscript).mock.calls.length;
      await flush(5_000);
      expect(vi.mocked(fetchTranscript).mock.calls.length).toBe(calls + 1);

      unmount();
      await flush(15_000);
      expect(vi.mocked(fetchTranscript).mock.calls.length).toBe(calls + 1);
    });

    it("still reads the transcript when the saved share cannot be loaded", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      calendar.meetings = [
        calendarMeeting({ status: CalendarStatus.Completed }),
      ];
      vi.mocked(getAssistantShare).mockRejectedValue(new Error("500"));

      renderAssistant("cal-1");
      await flush();

      expect(consoleError).toHaveBeenCalled();
      expect(fetchTranscript).toHaveBeenCalledWith("google_meet", CODE);
    });

    it("lets the mentor edit and remove lines of a finished meeting only", async () => {
      calendar.meetings = [
        calendarMeeting({ status: CalendarStatus.Completed }),
      ];
      vi.mocked(fetchTranscript).mockResolvedValue([
        segment("a", "Birinci"),
        segment("b", "İkinci"),
      ]);
      const { result } = renderAssistant("cal-1");
      await flush();
      expect(result.current.canEditTranscript).toBe(true);

      act(() => result.current.updateTranscriptLine("a", { text: "Düzelt" }));
      act(() => result.current.removeTranscriptLine("b"));

      expect(result.current.visibleTranscript.map(({ text }) => text)).toEqual([
        "Düzelt",
      ]);
    });

    it("keeps the transcript of a meeting that is still on read-only", async () => {
      calendar.meetings = [
        calendarMeeting({ scheduledAt: "2026-09-15T09:30:00Z" }),
      ];
      vi.mocked(fetchTranscript).mockResolvedValue([segment("a", "Canlı")]);
      const { result } = renderAssistant();
      await flush();

      act(() => result.current.updateTranscriptLine("a", { text: "Değişti" }));
      act(() => result.current.removeTranscriptLine("a"));

      expect(result.current.canEditTranscript).toBe(false);
      expect(result.current.visibleTranscript.map(({ text }) => text)).toEqual([
        "Canlı",
      ]);
    });
  });

  describe("the report", () => {
    beforeEach(() => {
      calendar.meetings = [
        calendarMeeting({ status: CalendarStatus.Completed }),
      ];
    });

    it("writes the report on its own 4 seconds after a transcript arrives", async () => {
      vi.mocked(fetchTranscript).mockResolvedValue([segment("a", "Merhaba")]);
      vi.mocked(generateMeetingReport).mockResolvedValue(report);
      const { result } = renderAssistant("cal-1");
      await flush();
      expect(generateMeetingReport).not.toHaveBeenCalled();

      await flush(4_000);

      // The backend reads the meeting's own transcript, so no lines are sent.
      expect(generateMeetingReport).toHaveBeenCalledWith("google_meet", CODE);
      expect(result.current.meetingReport?.summary).toBe("Özet");
      expect(result.current.reportStatus).toBe(BotStatus.Ok);
    });

    it("never asks for a report, on its own or by hand, when meeting reports are switched off", async () => {
      vi.mocked(useAiFeatures).mockReturnValue(
        aiFeatures({ meetingReport: false }),
      );
      vi.mocked(fetchTranscript).mockResolvedValue([segment("a", "Merhaba")]);
      const { result } = renderAssistant("cal-1");
      await flush();
      await flush(4_000);
      act(() => result.current.regenerateReport());
      await flush();

      expect(result.current.canReport).toBe(false);
      expect(generateMeetingReport).not.toHaveBeenCalled();
      expect(result.current.reportStatus).toBeNull();
      expect(result.current.visibleTranscript).toHaveLength(1);
    });

    it("asks for a transcript first when regenerating with none", async () => {
      const { result } = renderAssistant("cal-1");
      await flush();

      act(() => result.current.regenerateReport());

      expect(result.current.reportStatus).toBe(BotStatus.Err);
      expect(result.current.reportError).toBe(
        "Rapor için önce transkript gerekli.",
      );
      expect(generateMeetingReport).not.toHaveBeenCalled();
      await flush(6_000);
      expect(result.current.reportStatus).toBeNull();
    });

    it("hands a switched-off refusal of the report on so the switches are read again", async () => {
      const refusal = new ClientApiError(
        "off",
        403,
        BackendErrorCode.AiFeatureDisabled,
      );
      vi.mocked(fetchTranscript).mockResolvedValue([segment("a", "Merhaba")]);
      vi.mocked(generateMeetingReport).mockRejectedValue(refusal);
      renderAssistant("cal-1");
      await flush();
      await flush(4_000);

      expect(refused).toHaveBeenCalledWith(refusal);
    });

    it("shows why the report failed and lets it be tried again", async () => {
      vi.mocked(fetchTranscript).mockResolvedValue([segment("a", "Merhaba")]);
      vi.mocked(generateMeetingReport).mockRejectedValueOnce("timeout");
      const { result } = renderAssistant("cal-1");
      await flush();
      await flush(4_000);

      expect(result.current.reportError).toBe(
        "Toplantı raporu oluşturulamadı.",
      );

      vi.mocked(generateMeetingReport).mockResolvedValue(report);
      act(() => result.current.regenerateReport());
      await flush();
      expect(result.current.meetingReport?.summary).toBe("Özet");
    });
  });

  describe("publishing to the notebook", () => {
    beforeEach(() => {
      calendar.meetings = [
        calendarMeeting({ status: CalendarStatus.Completed }),
      ];
      vi.mocked(getAssistantShare).mockResolvedValue(
        share({
          transcript: [
            { id: "a", speaker: "Ayşe", text: "Merhaba", at: "" },
            { id: "b", speaker: "Ayşe", text: "  ", at: "" },
          ],
          report,
        }),
      );
    });

    it("sends only the transcript lines that have text", async () => {
      vi.mocked(publishTranscriptShare).mockResolvedValue(share());
      const { result } = renderAssistant("cal-1");
      await flush();

      await act(() => result.current.sendTranscript());

      expect(publishTranscriptShare).toHaveBeenCalledWith("cal-1", [
        { id: "a", speaker: "Ayşe", text: "Merhaba", at: "" },
      ]);
      expect(result.current.shareStatus).toBe(BotStatus.Ok);
    });

    it("shows why the transcript could not be sent", async () => {
      vi.mocked(publishTranscriptShare).mockRejectedValue("offline");
      const { result } = renderAssistant("cal-1");
      await flush();

      await act(() => result.current.sendTranscript());

      expect(result.current.shareStatus).toBe(BotStatus.Err);
      expect(result.current.shareError).toBe("Transkript gönderilemedi.");
    });

    it("sends the report, and shows why when it fails", async () => {
      vi.mocked(publishReportShare)
        .mockResolvedValueOnce(share())
        .mockRejectedValueOnce(new Error("S3 kapalı."));
      const { result } = renderAssistant("cal-1");
      await flush();

      await act(() => result.current.sendReport());
      expect(publishReportShare).toHaveBeenCalledWith(
        "cal-1",
        expect.objectContaining({ summary: "Özet" }),
      );
      expect(result.current.shareStatus).toBe(BotStatus.Ok);

      await act(() => result.current.sendReport());
      expect(result.current.shareError).toBe("S3 kapalı.");
    });

    it("still sends the report after transcript edits, which never feed it", async () => {
      vi.mocked(publishReportShare).mockResolvedValue(share());
      const { result } = renderAssistant("cal-1");
      await flush();
      act(() => result.current.updateTranscriptLine("a", { text: "Düzelt" }));

      await act(() => result.current.sendReport());

      expect(publishReportShare).toHaveBeenCalledWith(
        "cal-1",
        expect.objectContaining({ summary: "Özet" }),
      );
    });
  });

  describe("stopping the bot", () => {
    it("does nothing without a meeting that has a bot", async () => {
      const { result } = renderAssistant();

      await act(() => result.current.stopBot());

      expect(stopMeetingBot).not.toHaveBeenCalled();
    });

    it("shows why the bot could not be stopped", async () => {
      calendar.meetings = [
        calendarMeeting({ scheduledAt: "2026-09-15T09:30:00Z" }),
      ];
      vi.mocked(stopMeetingBot).mockRejectedValue("offline");
      const { result } = renderAssistant();
      await flush();

      await act(() => result.current.stopBot());

      expect(result.current.botStatus).toBe(BotStatus.Err);
      expect(result.current.botError).toBe("Toplantı asistanı durdurulamadı.");
      expect(updateMeeting).not.toHaveBeenCalled();
    });

    it("completes the meeting even when the final transcript cannot be read", async () => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      calendar.meetings = [
        calendarMeeting({ scheduledAt: "2026-09-15T09:30:00Z" }),
      ];
      const { result } = renderAssistant();
      await flush();
      vi.mocked(stopMeetingBot).mockResolvedValue();
      vi.mocked(fetchTranscript).mockRejectedValue(new Error("404"));

      await act(() => result.current.stopBot());

      expect(consoleError).toHaveBeenCalled();
      expect(result.current.selected?.status).toBe(MeetingStatus.Completed);
      expect(updateMeeting).toHaveBeenCalledWith("cal-1", {
        status: CalendarStatus.Completed,
        transcriptBotDispatched: true,
      });
      expect(calendar.refetch).toHaveBeenCalled();
      expect(generateMeetingReport).not.toHaveBeenCalled();
      expect(result.current.botStatus).toBe(BotStatus.Ok);
    });
  });

  it("leaves a meeting scheduled when its bot is stopped before the start", async () => {
    calendar.meetings = [
      calendarMeeting({ scheduledAt: "2026-09-15T10:03:00Z" }),
    ];
    vi.mocked(stopMeetingBot).mockResolvedValue();
    const { result } = renderAssistant();
    await flush();

    await act(() => result.current.stopBot());

    expect(stopMeetingBot).toHaveBeenCalledOnce();
    expect(updateMeeting).not.toHaveBeenCalled();
    expect(result.current.selected?.status).toBe(MeetingStatus.Scheduled);
    expect(result.current.botStatus).toBe(BotStatus.Ok);
  });

  it("follows a newly linked meeting", async () => {
    calendar.meetings = [
      calendarMeeting({ id: "cal-1" }),
      calendarMeeting({ id: "cal-2", agenda: "İkinci" }),
    ];
    const { result, rerender } = renderHook(
      ({ id }) => useMeetingAssistant(id),
      { initialProps: { id: "cal-1" }, wrapper: Turkish },
    );
    await flush();
    expect(result.current.selected?.id).toBe("cal-1");

    rerender({ id: "cal-2" });

    expect(result.current.selected?.id).toBe("cal-2");
    expect(result.current.targetMeetingId).toBe("cal-2");
  });
});
