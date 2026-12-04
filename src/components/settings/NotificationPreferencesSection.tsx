import { useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
} from "@/hooks/useNotificationPreferences";
import type { NotificationPreferences } from "@/types/settings";

const PREFERENCE_ROWS: {
  field: keyof NotificationPreferences;
  label: string;
}[] = [
  { field: "email_reminders_enabled", label: "Recordatorios" },
  { field: "email_card_alerts_enabled", label: "Vencimientos de tarjetas" },
];

export default function NotificationPreferencesSection() {
  const { data, isLoading } = useNotificationPreferences();
  const updatePreferences = useUpdateNotificationPreferences();
  const [error, setError] = useState<string | null>(null);

  const handleChange = (field: keyof NotificationPreferences, checked: boolean) => {
    setError(null);
    updatePreferences.mutate(
      { [field]: checked },
      {
        onError: (updateError) => {
          setError(
            updateError instanceof Error
              ? updateError.message
              : "No se pudieron guardar las preferencias",
          );
        },
      },
    );
  };

  return (
    <section className="mb-8">
      <div className="text-[11px] font-mono tracking-widest uppercase text-muted-foreground/60 mb-3 pb-2 border-b border-border">
        Notificaciones por email
      </div>
      <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-52" />
          </div>
        ) : (
          <div className="divide-y divide-border">
            {PREFERENCE_ROWS.map(({ field, label }) => (
              <div
                key={field}
                className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
              >
                <label htmlFor={`preference-${field}`} className="text-[13.5px]">
                  {label}
                </label>
                <Switch
                  id={`preference-${field}`}
                  checked={data?.[field] ?? false}
                  disabled={updatePreferences.isPending}
                  onCheckedChange={(checked) => handleChange(field, checked)}
                />
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Te enviamos un email el día del vencimiento, alrededor de las 8:00.
        </p>
        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      </div>
    </section>
  );
}
