import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/api";
import type { NotificationPreferences, NotificationPreferencesUpdate } from "@/types/settings";

const NOTIFICATION_PREFERENCES_QUERY_KEY = ["notification-preferences"] as const;

export function useNotificationPreferences() {
  return useQuery({
    queryKey: NOTIFICATION_PREFERENCES_QUERY_KEY,
    queryFn: () => apiFetch<NotificationPreferences>("/settings/notification-preferences"),
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: NotificationPreferencesUpdate) =>
      apiFetch<NotificationPreferences>("/settings/notification-preferences", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (preferences) => {
      queryClient.setQueryData(NOTIFICATION_PREFERENCES_QUERY_KEY, preferences);
      queryClient.invalidateQueries({ queryKey: NOTIFICATION_PREFERENCES_QUERY_KEY });
    },
  });
}
