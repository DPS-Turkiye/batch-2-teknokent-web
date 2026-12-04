"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
  usePathname,
  useRouter,
  useSearchParams,
  type ReadonlyURLSearchParams,
} from "next/navigation";
import { useState } from "react";

import type { MentorAvailabilityWeek } from "@/interfaces/mentor";
import { ToastTone } from "@/interfaces/toast";
import {
  canConfirmWeek,
  MENTOR_AVAILABILITY_EDIT_PARAM,
  opensAvailabilityEditor,
  showsWeekPrompt,
} from "@/lib/availability-week";
import { weekRangeLabel } from "@/lib/calendar";
import {
  confirmAvailabilityWeek,
  dismissAvailabilityWeek,
  getAvailabilityWeek,
} from "@/lib/client/mentor-profile";
import { calendarDay, errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/** Under the mentor profile's key, so saving the availability settings refreshes it too. */
export const MENTOR_AVAILABILITY_WEEK_QUERY_KEY = [
  "mentor-profile",
  "availability-week",
] as const;

export function useMentorAvailabilityWeek() {
  return useQuery({
    queryKey: MENTOR_AVAILABILITY_WEEK_QUERY_KEY,
    queryFn: getAvailabilityWeek,
  });
}

function useWeekRangeLabel(week: MentorAvailabilityWeek | undefined) {
  const locale = useLocale();
  return week
    ? weekRangeLabel(
        calendarDay(week.weekStart),
        calendarDay(week.weekEnd),
        locale,
      )
    : "";
}

function useConfirmWeek(onConfirmed?: () => void) {
  const t = useTranslations("availabilityWeek");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  return useMutation({
    mutationFn: confirmAvailabilityWeek,
    onSuccess: (week) => {
      queryClient.setQueryData(MENTOR_AVAILABILITY_WEEK_QUERY_KEY, week);
      showToast({ message: t("confirmed"), tone: ToastTone.Success });
      onConfirmed?.();
    },
    onError: (error) =>
      showToast({
        message: errorMessage(error, t("confirmFailed")),
        tone: ToastTone.Error,
      }),
  });
}

/**
 * The weekly "are your times still right?" prompt on mentor pages. It asks until the mentor confirms, changes their
 * times or puts it away for the week; "update" opens the availability editor in place.
 */
export function useAvailabilityWeekPrompt() {
  const t = useTranslations("availabilityWeek");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const week = useMentorAvailabilityWeek();
  const confirm = useConfirmWeek();
  const dismiss = useMutation({
    mutationFn: dismissAvailabilityWeek,
    onSuccess: (data) =>
      queryClient.setQueryData(MENTOR_AVAILABILITY_WEEK_QUERY_KEY, data),
    onError: (error) =>
      showToast({
        message: errorMessage(error, t("dismissFailed")),
        tone: ToastTone.Error,
      }),
  });

  const rangeLabel = useWeekRangeLabel(week.data);
  const isBusy = confirm.isPending || dismiss.isPending;

  return {
    isOpen:
      showsWeekPrompt(week.data, pathname, editorLinked(searchParams)) &&
      !isEditing,
    isEditing,
    rangeLabel,
    isBusy,
    confirm: () => confirm.mutate(),
    // Escape closes the dialog too; while an answer is on its way it must not send a second one.
    dismiss: () => {
      if (!isBusy) dismiss.mutate();
    },
    update: () => setIsEditing(true),
    closeEditor: () => setIsEditing(false),
  };
}

/** The "my times are still right" button inside the availability editor. */
export function useAvailabilityWeekConfirm(onConfirmed: () => void) {
  const week = useMentorAvailabilityWeek();
  const confirm = useConfirmWeek(onConfirmed);
  const rangeLabel = useWeekRangeLabel(week.data);
  return {
    canConfirm: canConfirmWeek(week.data),
    rangeLabel,
    isConfirming: confirm.isPending,
    confirm: () => confirm.mutate(),
  };
}

function editorLinked(params: ReadonlyURLSearchParams) {
  return opensAvailabilityEditor(params.get(MENTOR_AVAILABILITY_EDIT_PARAM));
}

/**
 * The availability editor on the profile page, opened straight away by the weekly e-mail's link
 * (`?availability=edit`), also when the link is followed on the page itself. Closing it drops the
 * parameter, so a reload does not open it again.
 */
export function useAvailabilityEditor() {
  const router = useRouter();
  const pathname = usePathname();
  const linked = editorLinked(useSearchParams());
  const [isOpen, setIsOpen] = useState(linked);
  const [wasLinked, setWasLinked] = useState(linked);
  if (linked !== wasLinked) {
    setWasLinked(linked);
    setIsOpen(linked);
  }
  return {
    isOpen,
    open: () => setIsOpen(true),
    close: () => {
      setIsOpen(false);
      if (linked) router.replace(pathname);
    },
  };
}
