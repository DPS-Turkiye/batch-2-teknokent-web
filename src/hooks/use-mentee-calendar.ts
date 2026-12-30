"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { useActionItemsForRequests } from "@/hooks/use-action-items";
import { useMeetings } from "@/hooks/use-meetings";
import { useMemberProgramEvents } from "@/hooks/use-member-program-events";
import { useMentorshipRequests } from "@/hooks/use-mentorship-requests";
import { useProcessPrograms } from "@/hooks/use-process-programs";
import { STARTUP_PROCESS_QUERY_KEY } from "@/hooks/use-startup-process";
import type { MeetingItem } from "@/interfaces/meeting";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import {
  CalendarFilter,
  MENTEE_WEEK_HOURS,
  startOfWeek,
  WEEK_DAY_COUNT,
  weekDays,
} from "@/lib/calendar";
import { ClientApiError } from "@/lib/client/api";
import { getStartupProcess } from "@/lib/client/startup-process";
import { formatDateRange } from "@/lib/format";
import { latestMeeting } from "@/lib/meet-link";
import {
  allDayProgramEvents,
  CalendarEntryKind,
  deliverableEntries,
  entriesOnDay,
  filterEntries,
  isOpenDeliverable,
  meetingEntries,
  programEntries,
  upcomingEntries,
  weekSummary,
} from "@/lib/mentee-calendar";
import { programEventRange, programEventsByDay } from "@/lib/program-calendar";

const UPCOMING_LIMIT = 3;
const PREP_LIMIT = 3;
const NOW_REFRESH_MS = 60_000;

/**
 * The mentee's week: mentorship meetings, the program's entries (events, special
 * days, and the weekly plan's sessions once their week has begun), and
 * deliverables from mentorship action items and Süreç assignments. It only
 * reads — meetings are requested from the mentor-request flow, not from here.
 */
export function useMenteeCalendar(importedMeetings: MeetingItem[] = []) {
  const texts = { t: useTranslations("calendar"), locale: useLocale() };
  const tProgram = useTranslations("programCalendar");
  const meetingsQuery = useMeetings({ pollPendingLinks: true });
  const requestsQuery = useMentorshipRequests(UserRole.Mentee);
  // A mentee outside a startup has no process; the calendar just shows no Süreç deliverables.
  const processQuery = useQuery({
    queryKey: STARTUP_PROCESS_QUERY_KEY,
    queryFn: getStartupProcess,
    retry: false,
  });
  const [filter, setFilter] = useState(CalendarFilter.All);
  const [cursor, setCursor] = useState(() => new Date());
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), NOW_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);

  const requestIds = useMemo(
    () =>
      (requestsQuery.data ?? [])
        .filter(
          (request) => request.status === MentorshipRequestStatus.Accepted,
        )
        .map((request) => request.id),
    [requestsQuery.data],
  );
  const actionItems = useActionItemsForRequests(requestIds);

  const weekStart = useMemo(() => startOfWeek(cursor), [cursor]);
  const days = useMemo(() => weekDays(weekStart, WEEK_DAY_COUNT), [weekStart]);
  const programRange = useMemo(() => programEventRange(days), [days]);
  const programQuery = useMemberProgramEvents(programRange);
  const showProgram = useProcessPrograms().programs.length > 1;

  const meetings = useMemo(() => {
    const byId = new Map<string, MeetingItem>();
    for (const meeting of [
      ...importedMeetings,
      ...(meetingsQuery.data ?? []),
    ]) {
      byId.set(meeting.id, meeting);
    }
    return [...byId.values()];
  }, [importedMeetings, meetingsQuery.data]);

  const entries = [
    ...meetingEntries(meetings, texts),
    ...programEntries(programQuery.data ?? [], tProgram, showProgram),
    ...deliverableEntries(
      [
        ...actionItems.byRequest.flat(),
        ...(processQuery.data?.assignments ?? []),
      ],
      texts,
    ),
  ];
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + WEEK_DAY_COUNT);
  const weekEntries = entries.filter(
    (entry) => entry.startsAt >= weekStart && entry.startsAt < weekEnd,
  );
  const visible = filterEntries(weekEntries, filter);

  const nextMeeting =
    upcomingEntries(
      entries.filter((entry) => entry.kind === CalendarEntryKind.Mentorship),
      now,
      1,
    )[0]?.meeting ?? null;
  const requestIndex = nextMeeting?.mentorshipRequestId
    ? requestIds.indexOf(nextMeeting.mentorshipRequestId)
    : -1;
  const prepItems = (actionItems.byRequest[requestIndex] ?? [])
    .filter(isOpenDeliverable)
    .sort((left, right) =>
      (left.dueDate ?? "9999").localeCompare(right.dueDate ?? "9999"),
    )
    .slice(0, PREP_LIMIT);

  function moveWeek(weeks: number) {
    setCursor((current) => {
      const next = new Date(current);
      next.setDate(next.getDate() + weeks * 7);
      return next;
    });
  }

  const firstDay = days[0];
  const lastDay = days[days.length - 1];
  // No startup means no process (the proxy answers 401); anything else is a real failure.
  const processFailed =
    processQuery.isError &&
    !(
      processQuery.error instanceof ClientApiError &&
      processQuery.error.status === 401
    );

  return {
    /** The open meeting as last fetched, so its Meet link appears once the backend adds it. */
    latestMeeting: (meeting: MeetingItem) =>
      latestMeeting(meeting, meetingsQuery.data ?? []),
    filter,
    setFilter,
    days,
    hours: MENTEE_WEEK_HOURS,
    now,
    rangeLabel: formatDateRange(
      new Intl.DateTimeFormat(texts.locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      firstDay ?? lastDay ?? new Date(),
      lastDay ?? new Date(),
    ),
    previous: () => moveWeek(-1),
    next: () => moveWeek(1),
    today: () => {
      const current = new Date();
      setCursor(current);
      setNow(current);
    },
    entriesByDay: days.map((day) =>
      entriesOnDay(
        visible.filter((entry) => !entry.allDay),
        day,
      ),
    ),
    /** The startup is in several programs, so each program entry says whose it is. */
    showProgram,
    allDayByDay: programEventsByDay(allDayProgramEvents(visible), days),
    /** The Program tab on a week without any program entry; the grid gives way to a short note. */
    noProgramThisWeek:
      filter === CalendarFilter.Program &&
      !programQuery.isLoading &&
      !programQuery.isError &&
      visible.length === 0,
    summary: weekSummary(weekEntries, texts),
    // Program entries come for the shown week only; a week not yet begun has no sessions to show anyway.
    upcoming: upcomingEntries(entries, now, UPCOMING_LIMIT),
    prep: nextMeeting ? { meeting: nextMeeting, items: prepItems } : null,
    isLoading: meetingsQuery.isLoading,
    sidebarLoading:
      requestsQuery.isLoading ||
      actionItems.isLoading ||
      processQuery.isLoading,
    sidebarError: actionItems.isError || processFailed,
    programLoadFailed: programQuery.isError,
    loadError: meetingsQuery.error,
  };
}
