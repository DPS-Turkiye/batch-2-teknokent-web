"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  deleteNotification,
  getNotifications,
  markNotificationRead,
} from "@/lib/client/notifications";
import { withoutSlotLines } from "@/lib/mentor-availability-days";
import type { DashboardNotification } from "@/types/landing";

export type { DashboardNotification } from "@/types/landing";

export const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;

// Counter-proposals used to be saved with the mentor's whole message, machine-readable line of times included.
function withReadableBodies(notifications: DashboardNotification[]) {
  return notifications.map((notification) => ({
    ...notification,
    body: withoutSlotLines(notification.body),
  }));
}

export function useDashboardNotifications() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: getNotifications,
    select: withReadableBodies,
    staleTime: 30_000,
  });
  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: (updated) => {
      queryClient.setQueryData(
        NOTIFICATIONS_QUERY_KEY,
        (current: typeof query.data) =>
          current?.map((notification) =>
            notification.id === updated.id ? updated : notification,
          ),
      );
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteNotification,
    onSuccess: (_, deletedId) => {
      queryClient.setQueryData(
        NOTIFICATIONS_QUERY_KEY,
        (current: typeof query.data) =>
          current?.filter((notification) => notification.id !== deletedId),
      );
    },
  });
  const notifications = query.data ?? [];

  return {
    deleteNotification: deleteMutation.mutateAsync,
    error: query.error,
    isLoading: query.isLoading,
    markRead: readMutation.mutateAsync,
    notifications,
    unreadCount: notifications.filter((notification) => !notification.readAt)
      .length,
  };
}
