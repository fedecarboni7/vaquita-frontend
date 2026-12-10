import type { CurrencyCode } from "@/types/transaction";

export type ReminderFrequency = "monthly" | "yearly";

export interface Reminder {
  id: string;
  user_id: string;
  title: string;
  amount: number | string | null;
  currency: CurrencyCode | null;
  account_id: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  frequency: ReminderFrequency;
  day_of_month: number;
  month: number | null;
  active: boolean;
  created_at: string;
}

export interface ReminderPayload {
  title: string;
  amount?: number | null;
  currency?: CurrencyCode | null;
  account_id?: string | null;
  category_id?: string | null;
  subcategory_id?: string | null;
  frequency: ReminderFrequency;
  day_of_month: number;
  month?: number | null;
  active?: boolean;
}

export type ReminderUpdatePayload = Partial<ReminderPayload>;

export interface Notification {
  id: string;
  user_id: string;
  type: "reminder" | "card_due";
  status: "pending" | "registered" | "dismissed";
  due_date: string;
  title: string;
  amount: number | string | null;
  currency: CurrencyCode | null;
  account_id: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  reminder_id: string | null;
  transaction_id: string | null;
  created_at: string;
  resolved_at: string | null;
  read_at: string | null;
  snoozed_until: string | null;
  is_read: boolean;
}

export interface NotificationCounts {
  pending_count: number;
  unread_count: number;
}

export interface NotificationsResponse {
  items: Notification[];
  pending_count: number;
  unread_count: number;
}