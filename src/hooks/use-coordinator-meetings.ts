"use client";

import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  MeetingListStatus,
  type CoordinatorMeetingFilters,
} from "@/interfaces/coordinator-meetings";
import { ToastTone } from "@/interfaces/toast";
import {
  downloadCoordinatorMeetings,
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
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

export const COORDINATOR_MEETINGS_QUERY_KEY = ["coordinator-meetings"] as const;

/**
 * The meetings list of coordinators and admins: its filters, one page of meetings and the meeting opened in the
 * detail. The backend picks the programs the caller may see and the default range (the last and next 30 days).
 */
export function useCoordinatorMeetings() {
  const t = useTranslations("coordinatorMeetings");
  const { showToast } = useToast();
  const [filters, setFilters] = useState<CoordinatorMeetingFilters>(
    EMPTY_MEETING_FILTERS,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rangeValid = isValidMeetingRange(filters.from, filters.to);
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
  // Once one day changes the other is pinned to the day on screen, so the backend does not move it. A cleared day
  // is "not set"; the mentor list belongs to the old range, so the mentor filter starts over.
  const setRange = (next: { from?: string; to?: string }) =>
    setFilters((current) => ({
      ...current,
      from:
        next.from === undefined
          ? (current.from ?? data?.from ?? null)
          : next.from || null,
      to:
        next.to === undefined
          ? (current.to ?? data?.to ?? null)
          : next.to || null,
      mentorId: null,
      page: 0,
    }));
  const statusCounts = data?.statusCounts ?? [];
  const total = data?.meetings.totalElements ?? 0;
  const download = useMutation({
    mutationFn: downloadCoordinatorMeetings,
    onError: (error: Error) =>
      showToast({
        message: errorMessage(error, t("exportFailed")),
        tone: ToastTone.Error,
      }),
  });
  // Only for a list that is on screen, so the file never holds other rows than the ones shown.
  const canExport =
    rangeValid &&
    query.isSuccess &&
    !query.isPlaceholderData &&
    total > 0 &&
    !download.isPending;

  return {
    meetings: data?.meetings.content ?? [],
    total,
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
    isRefreshing: query.isPlaceholderData,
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
    canExport,
    exportFile: () => {
      if (canExport) download.mutate({ ...filters, from, to });
    },
    selectedId,
    open: (meetingId: string) => setSelectedId(meetingId),
    close: () => setSelectedId(null),
    detail: detail.data ?? null,
    detailLoading: detail.isLoading,
    detailError: detail.error,
  };
}
