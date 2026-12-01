import { useState } from "react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import AmountInput from "@/components/ui/AmountInput";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { useCreateReminder, useDeleteReminder, useReminders, useUpdateReminder } from "@/hooks/useReminders";
import { formatAmountForDisplay, parseAmountForSubmission, sanitizeAmountInput } from "@/lib/amountInput";
import { formatCurrencyAmount } from "@/lib/utils";
import type { Reminder, ReminderFrequency, ReminderPayload } from "@/types/reminders";
import type { CurrencyCode } from "@/types/transaction";

interface ReminderFormState {
  title: string;
  amount: string;
  accountId: string;
  currency: CurrencyCode;
  categoryId: string;
  subcategoryId: string;
  frequency: ReminderFrequency;
  dayOfMonth: string;
  month: string;
}

const EMPTY_FORM: ReminderFormState = {
  title: "",
  amount: "",
  accountId: "",
  currency: "ARS",
  categoryId: "",
  subcategoryId: "",
  frequency: "monthly",
  dayOfMonth: "1",
  month: "1",
};

const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

function formatReminderAmount(reminder: Reminder): string | null {
  if (reminder.amount == null) return null;
  if (reminder.currency) return formatCurrencyAmount(Number(reminder.amount), reminder.currency);
  return new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 }).format(Number(reminder.amount));
}

function reminderToForm(reminder: Reminder): ReminderFormState {
  return {
    title: reminder.title,
    amount: reminder.amount == null ? "" : sanitizeAmountInput(String(reminder.amount)),
    accountId: reminder.account_id ?? "",
    currency: reminder.currency ?? "ARS",
    categoryId: reminder.category_id ?? "",
    subcategoryId: reminder.subcategory_id ?? "",
    frequency: reminder.frequency,
    dayOfMonth: String(reminder.day_of_month),
    month: String(reminder.month ?? 1),
  };
}

export default function RemindersSection() {
  const { data: reminders = [], isLoading } = useReminders();
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();
  const createReminder = useCreateReminder();
  const updateReminder = useUpdateReminder();
  const deleteReminder = useDeleteReminder();
  const [form, setForm] = useState<ReminderFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Reminder | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const expenseCategories = categories.filter((category) => category.type === "expense");
  const selectedAccount = accounts.find((account) => account.id === form.accountId);
  const selectedCategory = expenseCategories.find((category) => category.id === form.categoryId);
  const selectedCurrency = selectedAccount?.currency ?? form.currency;
  const isSaving = createReminder.isPending || updateReminder.isPending;

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFormOpen(false);
  };

  const startCreate = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setFormOpen(true);
  };

  const startEdit = (reminder: Reminder) => {
    setForm(reminderToForm(reminder));
    setEditingId(reminder.id);
    setFormOpen(true);
  };

  const handleSave = async () => {
    const title = form.title.trim();
    if (!title) {
      toast.error("Ingresá un título para el recordatorio");
      return;
    }

    const dayOfMonth = Number(form.dayOfMonth);
    if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
      toast.error("El día debe estar entre 1 y 31");
      return;
    }

    const parsedAmount = form.amount.trim() ? parseAmountForSubmission(form.amount) : null;
    if (form.amount.trim() && (parsedAmount == null || parsedAmount <= 0)) {
      toast.error("El monto debe ser mayor a 0");
      return;
    }

    const payload: ReminderPayload = {
      title,
      amount: parsedAmount,
      currency: selectedCurrency,
      account_id: form.accountId || null,
      category_id: form.categoryId || null,
      subcategory_id: form.subcategoryId || null,
      frequency: form.frequency,
      day_of_month: dayOfMonth,
      month: form.frequency === "yearly" ? Number(form.month) : null,
    };

    try {
      if (editingId) {
        await updateReminder.mutateAsync({ id: editingId, ...payload });
      } else {
        await createReminder.mutateAsync(payload);
      }
      resetForm();
    } catch {
      // Mutation hooks report API errors through a toast.
    }
  };

  const handleToggleActive = (reminder: Reminder) => {
    updateReminder.mutate({ id: reminder.id, active: !reminder.active });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteReminder.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      // Mutation hooks report API errors through a toast.
    }
  };

  const setAmountValue = (sanitized: string) => {
    setForm((current) => ({ ...current, amount: sanitized }));
  };

  return (
    <>
      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
          <div className="text-[11px] font-mono tracking-widest uppercase text-muted-foreground/60">Recordatorios</div>
          <Button type="button" size="sm" variant="outline" onClick={startCreate}>
            Agregar
          </Button>
        </div>

        {isLoading ? (
          <p className="py-3 text-xs text-muted-foreground">Cargando recordatorios...</p>
        ) : reminders.length === 0 ? (
          <p className="py-3 text-xs text-muted-foreground">Todavía no tenés recordatorios.</p>
        ) : (
          <ul className="divide-y divide-border">
            {reminders.map((reminder) => {
              const accountName = accounts.find((account) => account.id === reminder.account_id)?.name;
              const categoryName = categories.find((category) => category.id === reminder.category_id)?.name;
              const amountLabel = formatReminderAmount(reminder);
              const cadence = reminder.frequency === "monthly"
                ? `Todos los meses, día ${reminder.day_of_month}`
                : `Cada ${MONTHS[(reminder.month ?? 1) - 1]}, día ${reminder.day_of_month}`;
              return (
                <li key={reminder.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{reminder.title}</span>
                      {!reminder.active && <span className="text-[11px] text-muted-foreground">Pausado</span>}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {cadence}
                      {amountLabel ? ` · ${amountLabel}` : ""}
                      {accountName ? ` · ${accountName}` : ""}
                      {categoryName ? ` · ${categoryName}` : ""}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button type="button" size="sm" variant="ghost" onClick={() => handleToggleActive(reminder)}>
                      {reminder.active ? "Pausar" : "Activar"}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => startEdit(reminder)}>
                      Editar
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Eliminar ${reminder.title}`}
                      onClick={() => setDeleteTarget(reminder)}
                    >
                      <span aria-hidden="true">×</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {formOpen && (
          <div className="mt-3 space-y-3 rounded-lg border border-border bg-card p-4">
            <label className="block text-xs text-muted-foreground">
              Título
              <input
                value={form.title}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                maxLength={255}
                className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-muted-foreground"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-muted-foreground">
                Monto (opcional)
                <AmountInput
                  value={formatAmountForDisplay(form.amount)}
                  onChange={(event) => {
                    setAmountValue(sanitizeAmountInput(event.target.value.replace(/\./g, "")));
                  }}
                  onValueChange={(value) => {
                    setAmountValue(sanitizeAmountInput(value.replace(/\./g, ",")));
                  }}
                  className="mt-1 flex h-9 w-full rounded-md border border-border bg-background px-3 py-1 text-sm text-foreground outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  placeholder="0,00"
                />
              </label>
              <label className="text-xs text-muted-foreground">
                Moneda
                <select
                  value={selectedCurrency}
                  disabled={Boolean(selectedAccount)}
                  onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value as CurrencyCode }))}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground disabled:opacity-70"
                >
                  <option value="ARS">ARS</option>
                  <option value="USD">USD</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-muted-foreground">
                Cuenta (opcional)
                <select
                  value={form.accountId}
                  onChange={(event) => setForm((current) => ({ ...current, accountId: event.target.value }))}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">Sin cuenta</option>
                  {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
                </select>
              </label>
              <label className="text-xs text-muted-foreground">
                Categoría (opcional)
                <select
                  value={form.categoryId}
                  onChange={(event) => setForm((current) => ({ ...current, categoryId: event.target.value, subcategoryId: "" }))}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">Sin categoría</option>
                  {expenseCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </label>
            </div>

            {selectedCategory && selectedCategory.subcategories.length > 0 && (
              <label className="block text-xs text-muted-foreground">
                Subcategoría (opcional)
                <select
                  value={form.subcategoryId}
                  onChange={(event) => setForm((current) => ({ ...current, subcategoryId: event.target.value }))}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="">Sin subcategoría</option>
                  {selectedCategory.subcategories.map((subcategory) => (
                    <option key={subcategory.id} value={subcategory.id}>{subcategory.name}</option>
                  ))}
                </select>
              </label>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-muted-foreground">
                Frecuencia
                <select
                  value={form.frequency}
                  onChange={(event) => setForm((current) => ({ ...current, frequency: event.target.value as ReminderFrequency }))}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  <option value="monthly">Mensual</option>
                  <option value="yearly">Anual</option>
                </select>
              </label>
              <label className="text-xs text-muted-foreground">
                Día del mes
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={form.dayOfMonth}
                  onChange={(event) => setForm((current) => ({ ...current, dayOfMonth: event.target.value }))}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                />
              </label>
            </div>

            {form.frequency === "yearly" && (
              <label className="block text-xs text-muted-foreground">
                Mes
                <select
                  value={form.month}
                  onChange={(event) => setForm((current) => ({ ...current, month: event.target.value }))}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  {MONTHS.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
                </select>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" size="sm" variant="ghost" onClick={resetForm}>Cancelar</Button>
              <Button type="button" size="sm" onClick={() => void handleSave()} disabled={isSaving}>
                {isSaving ? "Guardando..." : editingId ? "Guardar cambios" : "Crear recordatorio"}
              </Button>
            </div>
          </div>
        )}
      </section>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar recordatorio?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará “{deleteTarget?.title}” y sus notificaciones pendientes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleDelete()} disabled={deleteReminder.isPending}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}