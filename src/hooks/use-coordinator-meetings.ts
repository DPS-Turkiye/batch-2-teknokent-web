"use client";

import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  MeetingListStatus,
  type CoordinatorMeetingFilters,
} from "@/interfaces/coordinator-meetings";
import {
  getCoordinatorMeeting,
  getCoordinatorMeetings,
} from "@/lib/client/coordinator-meetings";
import {
  EMPTY_MEETING_FILTERS,
  isValidMeetingRange,
  MEETING_LIST_STATUSES,
  meetingStatusCount,
} from "@/lib/coordinator-meetings";
import { isEnumValue } from "@/lib/enum";

export const COORDINATOR_MEETINGS_QUERY_KEY = ["coordinator-meetings"] as const;

/**
 * The meetings list of coordinators and admins: its filters, one page of meetings and the meeting opened in the
 * detail. The backend picks the programs the caller may see and the default range (the last and next 30 days).
 */
export function useCoordinatorMeetings() {
  const [filters, setFilters] = useState<CoordinatorMeetingFilters>(
    EMPTY_MEETING_FILTERS,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rangeGiven = filters.from !== null || filters.to !== null;
  const rangeValid =
    !rangeGiven || isValidMeetingRange(filters.from ?? "", filters.to ?? "");
  const query = useQuery({
    queryKey: [...COORDINATOR_MEETINGS_QUERY_KEY, "list", filters],
    queryFn: rangeValid ? () => getCoordinatorMeetings(filters) : skipToken,
    placeholderData: keepPreviousData,
  });
  const detail = useQuery({
    queryKey: [...COORDINATOR_MEETINGS_QUERY_KEY, "detail", selectedId],
    queryFn: selectedId ? () => getCoordinatorMeeting(selectedId) : skipToken,
  });

  const data = query.data;
  const from = filters.from ?? data?.from ?? "";
  const to = filters.to ?? data?.to ?? "";
  // Both ends are sent once either changes, so the backend never fills one in on its own.
  const setRange = (next: { from?: string; to?: string }) =>
    setFilters((current) => ({
      ...current,
      from: next.from ?? from,
      to: next.to ?? to,
      page: 0,
    }));
  const statusCounts = data?.statusCounts ?? [];

  return {
    meetings: data?.meetings.content ?? [],
    total: data?.meetings.totalElements ?? 0,
    page: filters.page + 1,
    totalPages: data?.meetings.totalPages ?? 0,
    programs: data?.programs ?? [],
    mentors: data?.mentors ?? [],
    statuses: MEETING_LIST_STATUSES.map((status) => ({
      status,
      count: meetingStatusCount(statusCounts, status),
    })),
    filters,
    from,
    to,
    rangeValid,
    isLoading: query.isLoading,
    error: query.error,
    setFrom: (value: string) => setRange({ from: value }),
    setTo: (value: string) => setRange({ to: value }),
    setProgram: (value: string) =>
      setFilters((current) => ({
        ...current,
        programId: value || null,
        mentorId: null,
        page: 0,
      })),
    setMentor: (value: string) =>
      setFilters((current) => ({
        ...current,
        mentorId: value || null,
        page: 0,
      })),
    setStatus: (value: string) =>
      setFilters((current) => ({
        ...current,
        status: isEnumValue(MeetingListStatus, value) ? value : null,
        page: 0,
      })),
    setPage: (page: number) =>
      setFilters((current) => ({ ...current, page: Math.max(0, page - 1) })),
    resetFilters: () => setFilters(EMPTY_MEETING_FILTERS),
    selectedId,
    open: (meetingId: string) => setSelectedId(meetingId),
    close: () => setSelectedId(null),
    detail: detail.data ?? null,
    detailLoading: detail.isLoading,
    detailError: detail.error,
  };
}
