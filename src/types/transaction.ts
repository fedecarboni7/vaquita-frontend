export type TransactionType = "expense" | "income" | "transfer";
export type CurrencyCode = "ARS" | "USD";
export type AccountTypeCode = "savings" | "checking" | "credit_card" | "digital_wallet" | "cash";

export interface CurrencyTotals {
  income: number;
  expenses: number;
  balance: number;
}

export interface ExpenseSummaryResponse {
  month: string;
  totals: Partial<Record<CurrencyCode, CurrencyTotals>>;
}

export interface Subcategory {
  id: string;
  name: string;
  category_id: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: CurrencyCode;
  account_id: string | null;
  category_id: string | null;
  category_name: string | null;
  category?: string | null;
  account: string | null;
  description: string | null;
  expense_date: string; // 'YYYY-MM-DD'
  subcategory_id: string | null;
  subcategory_name: string | null;
  note?: string | null;
  receipt_url?: string | null;
  installments?: number | null;
  account_destination_id?: string | null;
  account_destination?: string | null;
  account_destination_currency?: CurrencyCode | null;
  to_amount?: number | null;
  affects_balance?: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaginatedTransactions {
  items: Transaction[];
  total: number;
  has_more: boolean;
}

export interface Account {
  id: string;
  name: string;
  account_type: AccountTypeCode;
  currency: CurrencyCode;
  include_in_total: boolean;
  billing_period_start?: string | null;
  billing_period_end?: string | null;
  payment_due_date?: string | null;
  closed_period_balance?: number | null;
  balance: number;
  created_at: string;
}

export interface AccountSummary {
  account_id: string;
  account_name: string;
  currency: CurrencyCode;
  from: string;
  to: string;
  total_income: number;
  total_expenses: number;
  net_balance: number;
  transaction_count: number;
}

export interface Category {
  id: string;
  name: string;
  type: string;
  emoji: string | null;
  color: string | null;
  created_at: string;
  subcategories: Subcategory[];
}
