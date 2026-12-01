import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiFetch } from "@/api";
import type { Reminder, ReminderPayload, ReminderUpdatePayload } from "@/types/reminders";

const REMINDERS_QUERY_KEY = ["reminders"] as const;

export function useReminders() {
  return useQuery({
    queryKey: REMINDERS_QUERY_KEY,
    queryFn: () => apiFetch<Reminder[]>("/reminders"),
  });
}

function useReminderMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
  errorMessage: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: REMINDERS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : errorMessage);
    },
  });
}

export function useCreateReminder() {
  return useReminderMutation(
    (payload: ReminderPayload) =>
      apiFetch<Reminder>("/reminders", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    "No se pudo crear el recordatorio",
  );
}

export function useUpdateReminder() {
  return useReminderMutation(
    ({ id, ...payload }: ReminderUpdatePayload & { id: string }) =>
      apiFetch<Reminder>(`/reminders/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    "No se pudo actualizar el recordatorio",
  );
}

export function useDeleteReminder() {
  return useReminderMutation(
    (id: string) => apiFetch<void>(`/reminders/${id}`, { method: "DELETE" }),
    "No se pudo eliminar el recordatorio",
  );
}