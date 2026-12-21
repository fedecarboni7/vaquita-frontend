import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTransactions, useAvailableMonths } from "@/hooks/useTransactions";
import { useTransactionsSummary } from "@/hooks/useTransactionsSummary";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useAccounts } from "@/hooks/useAccounts";
import { useCategories } from "@/hooks/useCategories";
import { useBalanceVisibility } from "@/hooks/useBalanceVisibility";
import { useCurrency } from "@/hooks/useCurrency";
import { cn, formatCurrencyAmount } from "@/lib/utils";
import CurrencyToggle from "@/components/CurrencyToggle";
import FilterBar from "@/components/transactions/FilterBar";
import DayGroupedList from "@/components/transactions/DayGroupedList";
import TransactionDetailDrawer from "@/components/transactions/TransactionDetailDrawer";
import EditTransactionModal from "@/components/transactions/EditTransactionModal";
import CreateTransactionModal from "@/components/transactions/CreateTransactionModal";
import DeleteConfirmDialog from "@/components/transactions/DeleteConfirmDialog";
import type { Transaction, TransactionType, CurrencyCode } from "@/types/transaction";

const UNCATEGORIZED_CATEGORY_FILTER = "none";
const UNCATEGORIZED_SUBCATEGORY_FILTER = "none";

interface TransactionsNavigationState {
  month?: string;
  types?: TransactionType[];
  categoryIds?: string[];
  subcategoryIds?: string[];
}

type ScrollBehaviorPreference = "auto" | "smooth";

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function getCurrentMonth(): string {
  return getTodayKey().slice(0, 7);
}

function getButtonScrollBehavior(): ScrollBehaviorPreference {
  if (typeof window === "undefined") return "auto";
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

function findScrollTargetDate(transactions: Transaction[], todayKey: string): string | null {
  const dates = Array.from(new Set(transactions.map((transaction) => transaction.expense_date)))
    .sort((first, second) => second.localeCompare(first));

  if (dates.includes(todayKey)) return todayKey;
  return dates.find((date) => date < todayKey) ?? null;
}

function getOldestLoadedDate(transactions: Transaction[]): string | null {
  return transactions.reduce<string | null>(
    (oldest, transaction) =>
      oldest === null || transaction.expense_date < oldest ? transaction.expense_date : oldest,
    null,
  );
}

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthNav(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1);
  return d.toLocaleDateString("es-AR", { month: "short", year: "numeric" });
}

const MONTH_ABBREVIATIONS = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

function MonthPickerPanel({
  availableMonths,
  currentMonth,
  onSelect,
}: {
  availableMonths: string[];
  currentMonth: string;
  onSelect: (month: string) => void;
}) {
  const [pickerYear, setPickerYear] = useState(Number(currentMonth.slice(0, 4)));
  const availableSet = useMemo(() => new Set(availableMonths), [availableMonths]);

  useEffect(() => {
    setPickerYear(Number(currentMonth.slice(0, 4)));
  }, [currentMonth]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon-sm"
          className="h-7 w-7"
          onClick={() => setPickerYear((year) => year - 1)}
          aria-label="Año anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm font-semibold tabular-nums">{pickerYear}</span>
        <Button
          variant="ghost"
          size="icon-sm"
          className="h-7 w-7"
          onClick={() => setPickerYear((year) => year + 1)}
          aria-label="Año siguiente"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-4 gap-1">
        {MONTH_ABBREVIATIONS.map((abbreviation, index) => {
          const key = `${pickerYear}-${String(index + 1).padStart(2, "0")}`;
          const isAvailable = availableSet.has(key);
          const isCurrent = key === currentMonth;
          return (
            <button
              key={key}
              type="button"
              disabled={!isAvailable}
              onClick={() => onSelect(key)}
              className={cn(
                "h-8 rounded-md text-xs font-medium transition-colors",
                isCurrent
                  ? "bg-primary text-primary-foreground"
                  : isAvailable
                    ? "hover:bg-accent"
                    : "cursor-default text-muted-foreground/40"
              )}
            >
              {abbreviation}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SummaryCell({
  label,
  amount,
  currency,
  balancesVisible,
  className,
}: {
  label: string;
  amount: number | null;
  currency: CurrencyCode;
  balancesVisible: boolean;
  className?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 px-2 py-3">
      <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span className={cn("text-sm font-medium tabular-nums", className)}>
        {amount === null
          ? "—"
          : balancesVisible
            ? formatCurrencyAmount(amount, currency)
            : "••••••"}
      </span>
    </div>
  );
}

export default function TransactionsPage() {
  const location = useLocation();
  const navigationState = (location.state ?? {}) as TransactionsNavigationState;
  const { balancesVisible } = useBalanceVisibility();
  const { currency } = useCurrency();
  const [month, setMonth] = useState(() => navigationState.month ?? getCurrentMonth());
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [typeFilters, setTypeFilters] = useState<TransactionType[]>(
    () => navigationState.types ?? [],
  );
  const [accountFilters, setAccountFilters] = useState<string[]>([]);
  const [categoryFilters, setCategoryFilters] = useState<string[]>(
    () => navigationState.categoryIds ?? [],
  );
  const [subcategoryFilters, setSubcategoryFilters] = useState<string[]>(
    () => navigationState.subcategoryIds ?? [],
  );
  const [pagination, setPagination] = useState<{
    key: string;
    offset: number;
    items: Transaction[];
  }>({ key: "", offset: 0, items: [] });
  const [scrollRequestId, setScrollRequestId] = useState(0);

  const todayKey = useMemo(() => getTodayKey(), []);
  const openedOnCurrentMonthRef = useRef(month === getCurrentMonth());
  const initialAutoScrollDoneRef = useRef(false);
  const autoScrollLoadsRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pendingScrollRef = useRef<ScrollBehaviorPreference | null>(null);

  // Detail / Edit / Delete state
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();
  const { data: availableMonths = [] } = useAvailableMonths();
  const hasUncategorizedCategoryFilter = categoryFilters.includes(UNCATEGORIZED_CATEGORY_FILTER);
  const selectedCategoryIds = categoryFilters.filter(
    (categoryId) => categoryId !== UNCATEGORIZED_CATEGORY_FILTER
  );

  const getAllowedSubcategoryIds = useCallback(
    (selectedCategoryIds: string[]) => {
      const hasUncategorized = selectedCategoryIds.includes(UNCATEGORIZED_CATEGORY_FILTER);
      const regularCategoryIds = selectedCategoryIds.filter(
        (categoryId) => categoryId !== UNCATEGORIZED_CATEGORY_FILTER
      );

      if (hasUncategorized && regularCategoryIds.length === 0) {
        return new Set<string>();
      }

      const sourceCategories =
        regularCategoryIds.length === 0
          ? categories
          : categories.filter((category) => regularCategoryIds.includes(category.id));

      return new Set(sourceCategories.flatMap((category) => category.subcategories).map((subcategory) => subcategory.id));
    },
    [categories]
  );

  const effectiveSubcategoryFilters = useMemo(() => {
    if (categories.length === 0) {
      return subcategoryFilters;
    }

    const allowed = getAllowedSubcategoryIds(categoryFilters);
    return subcategoryFilters.filter(
      (subcategoryId) =>
        subcategoryId === UNCATEGORIZED_SUBCATEGORY_FILTER || allowed.has(subcategoryId)
    );
  }, [subcategoryFilters, categoryFilters, categories.length, getAllowedSubcategoryIds]);
  const hasUncategorizedSubcategoryFilter = effectiveSubcategoryFilters.includes(
    UNCATEGORIZED_SUBCATEGORY_FILTER
  );
  const selectedSubcategoryIds = effectiveSubcategoryFilters.filter(
    (subcategoryId) => subcategoryId !== UNCATEGORIZED_SUBCATEGORY_FILTER
  );

  const sharedFilters = {
    types: typeFilters,
    accountIds: accountFilters,
    categoryIds: selectedCategoryIds,
    subcategoryIds: selectedSubcategoryIds,
    uncategorized: hasUncategorizedCategoryFilter,
    noSubcategory: hasUncategorizedSubcategoryFilter,
    search: debouncedSearch,
  };
  const listFilterKey = JSON.stringify({ month, currency, ...sharedFilters });
  const isCurrentPagination = pagination.key === listFilterKey;
  const offset = isCurrentPagination ? pagination.offset : 0;

  const { data, isLoading, isFetching, isError, refetch } = useTransactions({
    month,
    ...sharedFilters,
    currency,
    limit: 100,
    offset,
  });

  // Only merge pages loaded for the current filter set.
  const transactions = useMemo(() => {
    if (offset === 0) return data?.items ?? [];
    const accumulatedItems = isCurrentPagination ? pagination.items : [];
    return [...accumulatedItems, ...(data?.items ?? [])];
  }, [offset, data?.items, isCurrentPagination, pagination.items]);
  const hasMore = data?.has_more ?? false;

  const {
    data: summaryData,
    isPending: isSummaryPending,
    isError: isSummaryError,
    refetch: refetchSummary,
  } = useTransactionsSummary({ month, ...sharedFilters });

  const activeTotals = summaryData?.totals[currency] ?? {
    income: 0,
    expenses: 0,
    balance: 0,
  };
  const summaryUnavailable = isSummaryError || (isSummaryPending && !summaryData);

  const resetPagination = useCallback(() => {
    setPagination({ key: listFilterKey, offset: 0, items: [] });
  }, [listFilterKey]);

  useEffect(() => {
    const requestedScrollBehavior = pendingScrollRef.current;
    const shouldAutoScroll =
      openedOnCurrentMonthRef.current &&
      !initialAutoScrollDoneRef.current &&
      month === todayKey.slice(0, 7);

    if (!requestedScrollBehavior && !shouldAutoScroll) return;
    if (isLoading || isFetching || !data) return;

    const oldestLoadedDate = getOldestLoadedDate(transactions);
    const needsMoreForToday =
      hasMore && (oldestLoadedDate === null || oldestLoadedDate >= todayKey);

    if (needsMoreForToday && autoScrollLoadsRef.current < 20) {
      autoScrollLoadsRef.current += 1;
      const nextPagination = {
        key: listFilterKey,
        offset: offset + 100,
        items: transactions,
      };
      queueMicrotask(() => setPagination(nextPagination));
      return;
    }

    const targetDate = findScrollTargetDate(transactions, todayKey);
    if (targetDate) {
      scrollContainerRef.current
        ?.querySelector(`[data-day="${targetDate}"]`)
        ?.scrollIntoView({
          block: "start",
          behavior: requestedScrollBehavior ?? "auto",
        });
    }

    if (requestedScrollBehavior) pendingScrollRef.current = null;
    if (shouldAutoScroll) initialAutoScrollDoneRef.current = true;
    autoScrollLoadsRef.current = 0;
  }, [
    data,
    isLoading,
    isFetching,
    hasMore,
    transactions,
    listFilterKey,
    scrollRequestId,
    offset,
    month,
    todayKey,
  ]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    resetPagination();
  };

  const handleGoToToday = () => {
    const currentMonthKey = getCurrentMonth();
    autoScrollLoadsRef.current = 0;

    if (month !== currentMonthKey) {
      setMonth(currentMonthKey);
      resetPagination();
    }

    pendingScrollRef.current = getButtonScrollBehavior();
    setScrollRequestId((previous) => previous + 1);
  };

  const handleMonthChange = (delta: number) => {
    setMonth((prev) => shiftMonth(prev, delta));
    resetPagination();
  };

  const handleSelectMonth = (targetMonth: string) => {
    setMonth(targetMonth);
    resetPagination();
    setMonthPickerOpen(false);
  };

  const handleTypesChange = (types: TransactionType[]) => {
    setTypeFilters(types);
    resetPagination();
  };

  const handleAccountsChange = (accountIds: string[]) => {
    setAccountFilters(accountIds);
    resetPagination();
  };

  const handleCategoriesChange = (categoryIds: string[]) => {
    setCategoryFilters(categoryIds);
    const allowedSubcategoryIds = getAllowedSubcategoryIds(categoryIds);
    setSubcategoryFilters((previous) =>
      previous.filter(
        (subcategoryId) =>
          subcategoryId === UNCATEGORIZED_SUBCATEGORY_FILTER ||
          allowedSubcategoryIds.has(subcategoryId)
      )
    );
    resetPagination();
  };

  const handleSubcategoriesChange = (subcategoryIds: string[]) => {
    const allowedSubcategoryIds = getAllowedSubcategoryIds(categoryFilters);
    setSubcategoryFilters(
      subcategoryIds.filter(
        (subcategoryId) =>
          subcategoryId === UNCATEGORIZED_SUBCATEGORY_FILTER ||
          allowedSubcategoryIds.has(subcategoryId)
      )
    );
    resetPagination();
  };

  const handleClearFilters = () => {
    setSearch("");
    setTypeFilters([]);
    setAccountFilters([]);
    setCategoryFilters([]);
    setSubcategoryFilters([]);
    resetPagination();
  };

  const handleLoadMore = () => {
    setPagination({ key: listFilterKey, offset: offset + 100, items: transactions });
  };

  const handleSelect = (t: Transaction) => {
    setSelectedTx(t);
    setDetailOpen(true);
  };

  const handleEdit = (t: Transaction) => {
    setSelectedTx(t);
    setEditOpen(true);
    setDetailOpen(false);
  };

  const handleDelete = (t: Transaction) => {
    setSelectedTx(t);
    setDeleteOpen(true);
    setDetailOpen(false);
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Content */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto">
        <div className="px-2 py-2 sm:px-4">
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-border py-2">
            <div className="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => handleMonthChange(-1)}
                aria-label="Mes anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>

              <Popover open={monthPickerOpen} onOpenChange={setMonthPickerOpen}>
                <PopoverTrigger
                  render={
                    <Button variant="ghost" className="h-8 px-2 text-sm font-semibold">
                      <span className="capitalize">{formatMonthNav(month)}</span>
                    </Button>
                  }
                />
                <PopoverContent align="start" className="w-64">
                  <MonthPickerPanel
                    availableMonths={availableMonths}
                    currentMonth={month}
                    onSelect={handleSelectMonth}
                  />
                </PopoverContent>
              </Popover>

              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => handleMonthChange(1)}
                aria-label="Mes siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>

              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2"
                onClick={handleGoToToday}
                aria-label="Ir a hoy"
              >
                <CalendarDays className="h-4 w-4" />
                <span className="hidden sm:inline">Hoy</span>
              </Button>
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <CurrencyToggle />

              <Popover>
                <PopoverTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Buscar"
                      className={cn(
                        "relative",
                        search ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      <Search className="h-4 w-4" />
                      {search.trim() !== "" && (
                        <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-primary" />
                      )}
                    </Button>
                  }
                />
                <PopoverContent align="end" className="w-[calc(100vw-2rem)] max-w-xs">
                  <div className="relative">
                    <input
                      className="filter-input w-full"
                      style={{ paddingRight: "2rem" }}
                      type="text"
                      placeholder="Buscar descripción..."
                      value={search}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      autoFocus
                    />
                    {search.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleSearchChange("")}
                        aria-label="Limpiar búsqueda"
                        className="absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              <FilterBar
                types={typeFilters}
                accountIds={accountFilters}
                categoryIds={categoryFilters}
                subcategoryIds={effectiveSubcategoryFilters}
                search={search}
                accounts={accounts}
                categories={categories}
                onTypesChange={handleTypesChange}
                onAccountsChange={handleAccountsChange}
                onCategoriesChange={handleCategoriesChange}
                onSubcategoriesChange={handleSubcategoriesChange}
                onClearFilters={handleClearFilters}
              />
            </div>
          </div>

          <div className="mb-3 rounded-lg border border-border bg-card">
            <div className="grid grid-cols-3 divide-x divide-border">
              <SummaryCell
                label="Ingresos"
                amount={summaryUnavailable ? null : activeTotals.income}
                currency={currency}
                balancesVisible={balancesVisible}
                className={summaryUnavailable ? "text-muted-foreground" : "text-green-500"}
              />
              <SummaryCell
                label="Gastos"
                amount={summaryUnavailable ? null : activeTotals.expenses}
                currency={currency}
                balancesVisible={balancesVisible}
                className={summaryUnavailable ? "text-muted-foreground" : "text-red-500"}
              />
              <SummaryCell
                label="Balance neto"
                amount={summaryUnavailable ? null : activeTotals.balance}
                currency={currency}
                balancesVisible={balancesVisible}
                className={
                  summaryUnavailable
                    ? "text-muted-foreground"
                    : activeTotals.balance >= 0
                      ? "text-green-500"
                      : "text-red-500"
                }
              />
            </div>
            {isSummaryError && (
              <div className="flex justify-center border-t border-border py-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void refetchSummary()}
                >
                  Reintentar
                </Button>
              </div>
            )}
          </div>

          {isLoading && transactions.length === 0 ? (
            <div className="p-4 space-y-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                  <Skeleton className="h-4 w-16" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center p-8 gap-3 text-muted-foreground">
              <p className="text-sm">Error al cargar transacciones</p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Reintentar
              </Button>
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex items-center justify-center p-8 text-muted-foreground">
              <p className="text-sm">
                {debouncedSearch ||
                typeFilters.length ||
                accountFilters.length ||
                categoryFilters.length ||
                effectiveSubcategoryFilters.length
                  ? "No hay transacciones con los filtros actuales"
                  : "No hay transacciones en este mes"}
              </p>
            </div>
          ) : (
            <DayGroupedList
              transactions={transactions}
              currency={currency}
              balancesVisible={balancesVisible}
              hasMore={hasMore}
              categories={categories}
              todayKey={todayKey}
              onLoadMore={handleLoadMore}
              onSelect={handleSelect}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          )}
        </div>
      </div>

      {/* Dialogs */}
      <Button
        onClick={() => setCreateOpen(true)}
        aria-label="Nueva transacción"
        className="fixed bottom-20 right-4 z-40 h-14 w-14 rounded-full p-0 shadow-lg md:bottom-8 md:right-8"
      >
        <Plus className="h-6 w-6" />
      </Button>

      {createOpen && (
        <CreateTransactionModal
          open={createOpen}
          onOpenChange={setCreateOpen}
        />
      )}

      <TransactionDetailDrawer
        transaction={selectedTx}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onEdit={() => handleEdit(selectedTx!)}
        onDelete={() => handleDelete(selectedTx!)}
      />

      {selectedTx && (
        <EditTransactionModal
          key={selectedTx.id}
          transaction={selectedTx}
          open={editOpen}
          onOpenChange={setEditOpen}
        />
      )}

      <DeleteConfirmDialog
        transactionId={selectedTx?.id ?? null}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </div>
  );
}
