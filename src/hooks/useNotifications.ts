import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiFetch } from "@/api";
import type { NotificationCounts, NotificationsResponse } from "@/types/reminders";

const NOTIFICATIONS_QUERY_KEY = ["notifications"] as const;

export function useNotifications() {
  return useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: () => apiFetch<NotificationsResponse>("/notifications"),
    refetchOnWindowFocus: true,
  });
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<NotificationCounts>("/notifications/mark-read", { method: "POST" }),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      const previous = queryClient.getQueryData<NotificationsResponse>(NOTIFICATIONS_QUERY_KEY);
      if (previous) {
        queryClient.setQueryData<NotificationsResponse>(NOTIFICATIONS_QUERY_KEY, {
          ...previous,
          unread_count: 0,
          items: previous.items.map((item) =>
            item.is_read
              ? item
              : { ...item, is_read: true, read_at: item.read_at ?? new Date().toISOString() },
          ),
        });
      }
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(NOTIFICATIONS_QUERY_KEY, context.previous);
      }
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudieron marcar las notificaciones como leídas",
      );
    },
    onSuccess: (counts) => {
      queryClient.setQueryData<NotificationsResponse>(NOTIFICATIONS_QUERY_KEY, (current) =>
        current
          ? {
              ...current,
              pending_count: counts.pending_count,
              unread_count: counts.unread_count,
            }
          : current,
      );
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    },
  });
}

export function useSnoozeNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/notifications/${id}/snooze`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "No se pudo descartar la notificación");
    },
  });
}

export function useDismissNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/notifications/${id}/dismiss`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY }),
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "No se pudo descartar la notificación");
    },
  });
}