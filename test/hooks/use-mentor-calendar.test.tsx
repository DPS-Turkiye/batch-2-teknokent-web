import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useMentorCalendar } from "@/hooks/use-mentor-calendar";
import { useMentorshipRequests } from "@/hooks/use-mentorship-requests";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import { Weekday } from "@/interfaces/mentor";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { CalendarFilter } from "@/lib/calendar";
import { getMeetings, postMeetingBatch } from "@/lib/client/meetings";
import {
  getAvailabilityRules,
  getMentorAvailability,
} from "@/lib/client/mentor-profile";
import { getMemberProgramEvents } from "@/lib/client/programs";
import { CALENDAR_MEETING_DURATION_MINUTES } from "@/lib/const";
import { mentorshipRequest } from "@test/fixtures/mentorship-requests";
import {
  lessonSession,
  workshopSession,
} from "@test/fixtures/program-calendar";
import { successQuery } from "@test/mocks/query-results";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => ({ session: { userId: "mentor-1" } }),
}));
vi.mock("@/hooks/use-mentorship-requests", () => ({
  useMentorshipRequests: vi.fn(),
  mentorshipRequestsQueryKey: (role: string) => ["mentorship-requests", role],
}));
vi.mock("@/hooks/use-programs", () => ({
  usePrograms: () => ({ data: [] }),
}));
const settings = vi.hoisted(() => ({
  defaultMeetingDurationMinutes: undefined as number | undefined,
}));
vi.mock("@/hooks/use-mentor-profile", () => ({
  useMentorAvailabilitySettings: () => ({
    data: {
      exceptions: [],
      defaultMeetingDurationMinutes: settings.defaultMeetingDurationMinutes,
    },
  }),
}));
vi.mock("@/components/mentorships/regular-mentorships-tab", () => ({
  REGULAR_MENTORSHIPS_QUERY_KEY: ["regular-mentorships"],
}));
vi.mock("@/lib/client/mentorships", () => ({
  getRegularMentorships: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/lib/client/programs", () => ({ getMemberProgramEvents: vi.fn() }));
vi.mock("@/lib/client/meetings", () => ({
  getMeetings: vi.fn(),
  postMeetingBatch: vi.fn(),
  postMeetingGuest: vi.fn(),
}));
vi.mock("@/lib/client/mentor-profile", () => ({
  getAvailabilityRules: vi.fn(),
  getMentorAvailability: vi.fn(),
  createAvailabilityRule: vi.fn(),
  deleteAvailabilityRule: vi.fn(),
}));

// Wednesday 21 Oct 2026, so the browsed week is Mon 19 – Fri 23.
const NOW = new Date(2026, 9, 21, 10, 0);
const at = (day: number, hour: number) =>
  new Date(2026, 9, day, hour, 0).toISOString();

function meeting(id: string, scheduledAt: string): MeetingItem {
  return {
    id,
    organizationId: "org-1",
    scheduledAt,
    durationMinutes: 45,
    status: MeetingStatus.Scheduled,
  };
}

function slot(id: string, startsAt: string, booked = false) {
  return { id, startsAt, durationMinutes: 30, booked };
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

async function renderCalendar() {
  const hook = renderHook(() => useMentorCalendar(), { wrapper });
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  await waitFor(() => expect(hook.result.current.rules).toHaveLength(3));
  return hook;
}

describe("useMentorCalendar", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    vi.mocked(getMemberProgramEvents).mockResolvedValue([
      lessonSession({ startsAt: at(19, 0) }),
      workshopSession({ startsAt: at(21, 0) }),
    ]);
    vi.mocked(getMeetings).mockResolvedValue([
      meeting("last-week", at(16, 14)),
      meeting("this-week", at(20, 14)),
      meeting("next-week", at(27, 14)),
    ]);
    vi.mocked(getMentorAvailability).mockResolvedValue([
      slot("next-week-free", at(27, 10)),
      slot("this-week-booked", at(22, 11), true),
      slot("this-week-free", at(22, 10)),
    ]);
    vi.mocked(getAvailabilityRules).mockResolvedValue([
      {
        id: "fri",
        dayOfWeek: Weekday.Friday,
        startTime: "14:00",
        endTime: "16:00",
        slotMinutes: 30,
      },
      {
        id: "mon-10",
        dayOfWeek: Weekday.Monday,
        startTime: "10:00",
        endTime: "12:00",
        slotMinutes: 30,
      },
      {
        id: "mon-09",
        dayOfWeek: Weekday.Monday,
        startTime: "09:00",
        endTime: "10:00",
        slotMinutes: 30,
      },
    ]);
    vi.mocked(useMentorshipRequests).mockReturnValue(
      successQuery([
        mentorshipRequest({
          id: "accepted",
          status: MentorshipRequestStatus.Accepted,
        }),
        mentorshipRequest({
          id: "pending",
          status: MentorshipRequestStatus.Pending,
        }),
      ]),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    settings.defaultMeetingDurationMinutes = undefined;
  });

  it("shows only the browsed week's meetings and free slots", async () => {
    const { result } = await renderCalendar();

    expect(result.current.meetings.map((m) => m.id)).toEqual(["this-week"]);
    expect(result.current.slots.map((s) => s.id)).toEqual(["this-week-free"]);
    expect(result.current.freeSlotCount).toBe(1);
    expect(result.current.days).toHaveLength(7);
  });

  it("offers the next seven days of free slots in order, whatever week is browsed", async () => {
    const { result } = await renderCalendar();
    act(() => result.current.nextWeek());

    expect(result.current.upcomingSlots.map((s) => s.id)).toEqual([
      "this-week-free",
      "next-week-free",
    ]);
  });

  it("orders availability rules by weekday, then start time", async () => {
    const { result } = await renderCalendar();

    expect(result.current.rules.map((r) => r.id)).toEqual([
      "mon-09",
      "mon-10",
      "fri",
    ]);
  });

  it("lists only accepted mentorships", async () => {
    const { result } = await renderCalendar();

    expect(result.current.mentorships.map((m) => m.id)).toEqual(["accepted"]);
  });

  it("filters what the grid shows by tab", async () => {
    const { result } = await renderCalendar();

    act(() => result.current.setFilter(CalendarFilter.Mentorship));
    expect(result.current.meetings).toHaveLength(1);
    expect(result.current.slots).toEqual([]);

    act(() => result.current.setFilter(CalendarFilter.Availability));
    expect(result.current.meetings).toEqual([]);
    expect(result.current.slots).toHaveLength(1);

    act(() => result.current.setFilter(CalendarFilter.Program));
    expect(result.current.meetings).toEqual([]);
    expect(result.current.slots).toEqual([]);
  });

  it("puts the program's entries under their weekday for All and Program, and not for the other tabs", async () => {
    const { result } = await renderCalendar();
    await waitFor(() => expect(result.current.programEventCount).toBe(2));

    expect(
      result.current.programEventsByWeekday.map((day) =>
        day.map((event) => event.id),
      ),
    ).toEqual([["session-lesson"], [], ["session-workshop"], [], [], [], []]);
    expect(vi.mocked(getMemberProgramEvents).mock.calls[0]?.[0]).toEqual({
      from: new Date(2026, 9, 19),
      to: new Date(2026, 9, 26),
    });

    act(() => result.current.setFilter(CalendarFilter.Program));
    expect(result.current.programEventCount).toBe(2);
    act(() => result.current.setFilter(CalendarFilter.Mentorship));
    expect(result.current.programEventCount).toBe(0);
    act(() => result.current.setFilter(CalendarFilter.Availability));
    expect(result.current.programEventCount).toBe(0);
  });

  it("reports a program calendar that could not be loaded", async () => {
    vi.mocked(getMemberProgramEvents).mockRejectedValue(new Error("boom"));
    const { result } = await renderCalendar();

    await waitFor(() => expect(result.current.programLoadFailed).toBe(true));
    expect(result.current.programEventCount).toBe(0);
  });

  it("moves between weeks and back to this one", async () => {
    const { result } = await renderCalendar();

    act(() => result.current.nextWeek());
    expect(result.current.meetings.map((m) => m.id)).toEqual(["next-week"]);

    act(() => {
      result.current.previousWeek();
      result.current.previousWeek();
    });
    expect(result.current.meetings.map((m) => m.id)).toEqual(["last-week"]);

    act(() => result.current.thisWeek());
    expect(result.current.meetings.map((m) => m.id)).toEqual(["this-week"]);
  });

  it("makes a new meeting as long as the clicked slot, else the mentor's default", async () => {
    settings.defaultMeetingDurationMinutes = 30;
    const { result } = await renderCalendar();

    expect(result.current.newMeetingDuration(20)).toBe(20);
    expect(result.current.newMeetingDuration(null)).toBe(30);
    expect(result.current.newMeetingDuration()).toBe(30);
  });

  it("falls back to the fixed length before the mentor's default is known", async () => {
    const { result } = await renderCalendar();

    expect(result.current.newMeetingDuration(null)).toBe(
      CALENDAR_MEETING_DURATION_MINUTES,
    );
  });

  it("keeps a cancelled meeting off the calendar, so its time shows free", async () => {
    vi.mocked(getMeetings).mockResolvedValue([
      meeting("this-week", at(20, 14)),
      { ...meeting("cancelled", at(21, 14)), status: MeetingStatus.Cancelled },
    ]);
    const { result } = await renderCalendar();

    await waitFor(() =>
      expect(result.current.meetings.map((m) => m.id)).toEqual(["this-week"]),
    );
  });

  it("offers a cancel only before a planned meeting starts", async () => {
    const { result } = await renderCalendar();

    expect(result.current.canCancel(meeting("ahead", at(21, 11)))).toBe(true);
    expect(result.current.canCancel(meeting("started", at(21, 10)))).toBe(
      false,
    );
    expect(
      result.current.canCancel({
        ...meeting("done", at(22, 10)),
        status: MeetingStatus.Completed,
      }),
    ).toBe(false);
  });

  it("hands back the newest copy of an opened meeting", async () => {
    const linked = {
      ...meeting("this-week", at(20, 14)),
      meetLink: "https://meet.google.com/abc-defg-hij",
    };
    vi.mocked(getMeetings).mockResolvedValue([linked]);
    const { result } = await renderCalendar();
    await waitFor(() => expect(result.current.meetings).toHaveLength(1));

    expect(
      result.current.latestMeeting(meeting("this-week", at(20, 14))),
    ).toEqual(linked);
  });

  it("sends the whole session in one call and leaves an empty link to Menton", async () => {
    vi.mocked(postMeetingBatch).mockResolvedValue([
      meeting("created", at(22, 10)),
    ]);
    const { result } = await renderCalendar();
    const session = {
      scheduledAt: at(22, 10),
      durationMinutes: 30,
      agenda: "Yol haritası",
      recipients: [
        { programId: "p1", organizationId: "org-1" },
        { programId: "p1", organizationId: "org-2" },
      ],
      copyToMentorIds: ["mentor-2"],
    };

    await act(() => result.current.addMeetings({ ...session, meetLink: "" }));

    expect(postMeetingBatch).toHaveBeenCalledTimes(1);
    expect(vi.mocked(postMeetingBatch).mock.calls[0]?.[0]).toEqual(session);
  });
});
