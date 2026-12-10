import { useState } from "react";
import { Bell, CalendarClock, Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import TransactionDraftCard from "@/components/TransactionDraftCard";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { useDismissNotification, useNotifications, useSnoozeNotification } from "@/hooks/useNotifications";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { formatCurrencyAmount } from "@/lib/utils";
import type { Notification as AppNotification } from "@/types/reminders";

interface NotificationBellProps {
  count: number;
  onClick: () => void;
}

export function NotificationBell({ count, onClick }: NotificationBellProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onClick}
      aria-label={count > 0 ? `Notificaciones: ${count} sin leer` : "Notificaciones"}
      title="Notificaciones"
      className="relative h-9 w-9 shrink-0 md:h-8 md:w-8"
    >
      <Bell className="h-4 w-4" />
      {count > 0 && (
        <Badge className="absolute -right-1 -top-1 min-w-4 justify-center px-1 text-[10px] leading-4">
          {count > 99 ? "99+" : count}
        </Badge>
      )}
    </Button>
  );
}

function parseLocalDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
    return null;
  }
  return parsed;
}

function getLocalDayNumber(value: Date): number {
  return Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()) / 86_400_000;
}

function formatDueDate(value: string): string {
  const parsed = parseLocalDate(value);
  return parsed?.toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" }) ?? value;
}

function formatAmount(amount: number | string, currency: string | null): string {
  const numericAmount = Number(amount);
  if (currency === "ARS" || currency === "USD") {
    return formatCurrencyAmount(numericAmount, currency);
  }
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(numericAmount);
}

function getCardDueMessage(notification: AppNotification): string {
  const dueDate = parseLocalDate(notification.due_date);
  if (!dueDate) return `${notification.title} tiene un vencimiento próximo.`;
  const daysUntilDue = getLocalDayNumber(dueDate) - getLocalDayNumber(new Date());
  if (daysUntilDue === 0) return `${notification.title} vence hoy.`;
  if (daysUntilDue === 1) return `${notification.title} vence mañana.`;
  if (daysUntilDue > 1) return `${notification.title} vence en ${daysUntilDue} días.`;
  const overdueDays = Math.abs(daysUntilDue);
  return `${notification.title} venció hace ${overdueDays} ${overdueDays === 1 ? "día" : "días"}.`;
}

function canSnoozeDueDate(value: string): boolean {
  const dueDate = parseLocalDate(value);
  if (!dueDate) return false;
  return getLocalDayNumber(dueDate) - getLocalDayNumber(new Date()) > 1;
}

function buildDraftData(
  notification: AppNotification,
  accounts: ReturnType<typeof useAccounts>["data"] extends (infer T)[] | undefined ? T[] : never,
  categories: ReturnType<typeof useCategories>["data"] extends (infer T)[] | undefined ? T[] : never,
): Record<string, unknown> {
  const account = accounts.find((item) => item.id === notification.account_id);
  const category = categories.find((item) => item.id === notification.category_id);
  const subcategory = category?.subcategories.find((item) => item.id === notification.subcategory_id);
  return {
    type: "expense",
    description: notification.title,
    expense_date: notification.due_date,
    amount: notification.amount ?? undefined,
    currency: notification.currency ?? account?.currency ?? "ARS",
    account_id: notification.account_id ?? undefined,
    account: account?.name,
    category_id: notification.category_id ?? undefined,
    category: category?.name,
    category_name: category?.name,
    subcategory_id: notification.subcategory_id ?? undefined,
    subcategory: subcategory?.name,
    subcategory_name: subcategory?.name,
  };
}

function UnreadDot({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />;
}

interface NotificationPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newNotificationIds: Set<string>;
}

export function NotificationPanel({ open, onOpenChange, newNotificationIds }: NotificationPanelProps) {
  const [registering, setRegistering] = useState<AppNotification | null>(null);
  const isMobile = useMediaQuery("(max-width: 767px)");
  const notificationsQuery = useNotifications();
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();
  const dismissNotification = useDismissNotification();
  const snoozeNotification = useSnoozeNotification();
  const notifications = notificationsQuery.data?.items ?? [];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className="max-h-[85dvh] w-full gap-0 overflow-hidden p-0 md:max-h-none md:w-[28rem]"
      >
        <SheetHeader className="min-w-0 border-b border-border pr-12">
          <SheetTitle>Notificaciones</SheetTitle>
          <SheetDescription>
            {notificationsQuery.data?.pending_count ?? 0} pendientes
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {registering ? (
            <div className="space-y-3">
              <Button type="button" variant="ghost" size="sm" onClick={() => setRegistering(null)}>
                <X className="h-4 w-4" />
                Volver a notificaciones
              </Button>
              <TransactionDraftCard
                data={buildDraftData(registering, accounts, categories)}
                notificationId={registering.id}
                onConfirmed={() => {
                  setRegistering(null);
                  void notificationsQuery.refetch();
                }}
                onCancelled={() => setRegistering(null)}
              />
            </div>
          ) : notificationsQuery.isLoading ? (
            <div className="py-10 text-center text-sm text-muted-foreground">Cargando notificaciones...</div>
          ) : notifications.length === 0 ? (
            <div className="flex min-h-40 flex-col items-center justify-center gap-2 text-center">
              <CalendarClock className="h-5 w-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No tenés notificaciones pendientes.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {notifications.map((notification) => (
                <li key={notification.id} className="min-w-0 py-4 first:pt-0 last:pb-0">
                  {notification.type === "card_due" ? (
                    <>
                      <p className="flex items-start gap-2 break-words text-sm font-medium">
                        <UnreadDot visible={newNotificationIds.has(notification.id)} />
                        <span className="min-w-0">{getCardDueMessage(notification)}</span>
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatDueDate(notification.due_date)}</p>
                      <div className="mt-3 flex min-w-0 justify-end gap-2">
                        {canSnoozeDueDate(notification.due_date) && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={snoozeNotification.isPending}
                            onClick={() => snoozeNotification.mutate(notification.id)}
                            className="h-9 shrink-0 md:h-7"
                            title="Ocultar hasta el día anterior al vencimiento"
                          >
                            <X className="h-3.5 w-3.5" />
                            Descartar
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={dismissNotification.isPending}
                          onClick={() => dismissNotification.mutate(notification.id)}
                          className="h-9 shrink-0 md:h-7"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Ya la pagué
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="flex items-start gap-2 break-words text-sm font-medium">
                        <UnreadDot visible={newNotificationIds.has(notification.id)} />
                        <span className="min-w-0">{notification.title}</span>
                      </p>
                      <div className="mt-1 flex min-w-0 items-center justify-between gap-3 text-xs text-muted-foreground">
                        <span className="min-w-0 break-words">
                          {notification.amount != null
                            ? formatAmount(notification.amount, notification.currency)
                            : "Monto sin definir"}
                        </span>
                        <span className="shrink-0">{formatDueDate(notification.due_date)}</span>
                      </div>
                      <div className="mt-3 flex min-w-0 justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={dismissNotification.isPending}
                          onClick={() => dismissNotification.mutate(notification.id)}
                          className="h-9 shrink-0 md:h-7"
                        >
                          <X className="h-3.5 w-3.5" />
                          Descartar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setRegistering(notification)}
                          className="h-9 shrink-0 md:h-7"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Registrar
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}