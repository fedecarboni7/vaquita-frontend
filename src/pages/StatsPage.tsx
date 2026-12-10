import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ValueType } from "recharts/types/component/DefaultTooltipContent";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useStats } from "@/hooks/useStats";
import { useCategories } from "@/hooks/useCategories";
import { formatCurrencyAmount } from "@/lib/utils";
import { getCategoryColor, getCategoryEmoji } from "@/lib/categoryDisplay";
import { useBalanceVisibility } from "@/hooks/useBalanceVisibility";
import { useCurrency } from "@/hooks/useCurrency";
import CurrencyToggle from "@/components/CurrencyToggle";
import BudgetsSection from "@/components/budgets/BudgetsSection";
import type { StatsCategoryExpenseItem, StatsSubcategoryExpenseItem } from "@/types/stats";
import type { Category, CurrencyCode } from "@/types/transaction";

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "#cc7a2f",
  "#7a5ccf",
  "#3a8f84",
  "#d95f5f",
  "#5f78d9",
];

const DISTINCT_SEQUENCE_ORDER = [
  "#1f78b4",
  "#33a02c",
  "#e31a1c",
  "#ff7f00",
  "#6a3d9a",
  "#95cdeb",
  "#b2df8a",
  "#fb9a99",
  "#fdbf6f",
  "#cab2d6",
  "#08b2a7",
  "#e3e342",
  "#b15928",
  "#8a8a84",
];

const getSubcategorySliceColor = (index: number): string =>
  DISTINCT_SEQUENCE_ORDER[index % DISTINCT_SEQUENCE_ORDER.length];

const NONE_FILTER_VALUE = "none";

function getCurrentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(year, monthNumber - 1 + delta);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(year, monthNumber - 1, 1);
  return date.toLocaleDateString("es-AR", { month: "long", year: "numeric" });
}

function formatShortMonthLabel(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(year, monthNumber - 1, 1);
  return date.toLocaleDateString("es-AR", { month: "short" });
}

function formatPercent(delta: number): string {
  const arrow = delta >= 0 ? "↑" : "↓";
  const value = Math.abs(delta).toLocaleString("es-AR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${arrow} ${value}%`;
}

function formatCompactNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return "0";
  }
  return new Intl.NumberFormat("es-AR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function tooltipCurrencyFormatter(value: ValueType | undefined, currency: CurrencyCode): string {
  const rawValue = Array.isArray(value) ? value[0] : value;
  const amount = Number(rawValue);
  if (!Number.isFinite(amount)) {
    return "-";
  }
  return formatCurrencyAmount(amount, currency);
}

function getDeltaClasses(metric: "income" | "expenses" | "balance", delta: number): string {
  const wentUp = delta > 0;
  const isGood = metric === "expenses" ? !wentUp : wentUp;
  return isGood ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400";
}

function MetricCard({
  label,
  total,
  delta,
  metric,
  currency,
}: {
  label: string;
  total: number;
  delta: number | null;
  metric: "income" | "expenses" | "balance";
  currency: CurrencyCode;
}) {
  const { balancesVisible } = useBalanceVisibility();
  return (
    <article className="rounded-lg border border-border bg-card p-4">
      <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-semibold leading-tight break-words">{balancesVisible ? formatCurrencyAmount(total, currency) : "••••••"}</p>
      {delta !== null && (
        <p className={`mt-1 text-sm font-medium ${getDeltaClasses(metric, delta)}`}>
          {formatPercent(delta)}
        </p>
      )}
    </article>
  );
}

function CardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="rounded-lg border border-border bg-card p-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-7 w-36" />
          <Skeleton className="mt-2 h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

function ChartsSkeleton() {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <Skeleton className="mb-4 h-5 w-48" />
          <Skeleton className="h-[280px] w-full" />
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <Skeleton className="mb-4 h-5 w-48" />
          <Skeleton className="h-[280px] w-full" />
        </div>
      </div>
      <div className="mt-4 rounded-lg border border-border bg-card p-4">
        <Skeleton className="mb-4 h-5 w-56" />
        <Skeleton className="h-[320px] w-full" />
      </div>
    </>
  );
}

function StatsCharts({
  expensesByCategory,
  expensesBySubcategory,
  incomeByCategory,
  incomeBySubcategory,
  monthlySeries,
  selectedCategory,
  onSelectCategory,
  onClearCategory,
  selectedIncomeCategory,
  onSelectIncomeCategory,
  onClearIncomeCategory,
  onOpenSubcategory,
  currency,
  categories,
}: {
  expensesByCategory: StatsCategoryExpenseItem[];
  expensesBySubcategory: Record<string, StatsSubcategoryExpenseItem[]>;
  incomeByCategory: StatsCategoryExpenseItem[];
  incomeBySubcategory: Record<string, StatsSubcategoryExpenseItem[]>;
  monthlySeries: Array<{
    month: string;
    total_income: number;
    total_expenses: number;
    net_balance: number;
  }>;
  selectedCategory: string | null;
  onSelectCategory: (category: string) => void;
  onClearCategory: () => void;
  selectedIncomeCategory: string | null;
  onSelectIncomeCategory: (category: string) => void;
  onClearIncomeCategory: () => void;
  onOpenSubcategory: (
    transactionType: "expense" | "income",
    categoryName: string,
    subcategoryName: string | null,
  ) => void;
  currency: CurrencyCode;
  categories: Category[];
}) {
  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.name, c])),
    [categories],
  );

  const getCategoryColorForName = (name: string, fallbackIndex: number): string => {
    const cat = categoryNameMap.get(name);
    return cat ? getCategoryColor(cat) : CHART_COLORS[fallbackIndex % CHART_COLORS.length];
  };

  const getCategoryEmojiForName = (name: string): string => {
    const cat = categoryNameMap.get(name);
    return cat ? getCategoryEmoji(cat) : "";
  };

  const isSubcategoryView = selectedCategory !== null;
  const subcategoryData = selectedCategory
    ? expensesBySubcategory[selectedCategory] ?? []
    : [];
  const chartData = isSubcategoryView ? subcategoryData : expensesByCategory;
  const donutTitle = isSubcategoryView
    ? `Gastos por subcategoría de ${selectedCategory}`
    : "Gastos por categoría";
  const donutEmptyState = isSubcategoryView
    ? "No hay gastos por subcategoría para esta categoría."
    : "No hay gastos por categoría este mes.";
  const donutNameKey = isSubcategoryView ? "subcategory_name" : "category_name";

  const isIncomeSubcategoryView = selectedIncomeCategory !== null;
  const incomeSubcategoryData = selectedIncomeCategory
    ? incomeBySubcategory[selectedIncomeCategory] ?? []
    : [];
  const incomeChartData = isIncomeSubcategoryView ? incomeSubcategoryData : incomeByCategory;
  const incomeDonutTitle = isIncomeSubcategoryView
    ? `Ingresos por subcategoría de ${selectedIncomeCategory}`
    : "Ingresos por categoría";
  const incomeDonutEmptyState = isIncomeSubcategoryView
    ? "No hay ingresos por subcategoría para esta categoría."
    : "No hay ingresos por categoría este mes.";
  const incomeDonutNameKey = isIncomeSubcategoryView ? "subcategory_name" : "category_name";
  const expenseCategoryHasRecords = expensesByCategory.some(
    (item) => item.category_name === selectedCategory,
  );
  const incomeCategoryHasRecords = incomeByCategory.some(
    (item) => item.category_name === selectedIncomeCategory,
  );

  const lineAndBarData = useMemo(
    () =>
      monthlySeries.map((item) => ({
        ...item,
        label: formatShortMonthLabel(item.month),
      })),
    [monthlySeries],
  );

  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{donutTitle}</h2>
            {isSubcategoryView && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={onClearCategory}
              >
                ← Volver
              </Button>
            )}
          </div>
          {chartData.length === 0 ? (
            <div className="mt-4 flex h-[250px] flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border text-sm text-muted-foreground md:h-[280px]">
              <span>{donutEmptyState}</span>
              {isSubcategoryView && expenseCategoryHasRecords && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenSubcategory("expense", selectedCategory!, null)}
                >
                  Ver registros sin subcategoría
                </Button>
              )}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3">
              <div className="h-[220px] w-full md:h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip
                    formatter={(value) => tooltipCurrencyFormatter(value, currency)}
                    contentStyle={{
                      border: "1px solid var(--border)",
                      borderRadius: "8px",
                      background: "var(--card)",
                    }}
                  />
                  <Pie
                    data={chartData}
                    dataKey="total"
                    nameKey={donutNameKey}
                    innerRadius="50%"
                    outerRadius="78%"
                    paddingAngle={2}
                  >
                    {chartData.map((item, index) => {
                      const catName = isSubcategoryView ? selectedCategory! : (item as StatsCategoryExpenseItem).category_name;
                      return (
                        <Cell
                          key={index}
                          fill={isSubcategoryView ? getSubcategorySliceColor(index) : getCategoryColorForName(catName, index)}
                          onClick={
                            isSubcategoryView
                              ? () =>
                                  onOpenSubcategory(
                                    "expense",
                                    selectedCategory!,
                                    (item as StatsSubcategoryExpenseItem).subcategory_name,
                                  )
                              : () => onSelectCategory((item as StatsCategoryExpenseItem).category_name)
                          }
                          className="cursor-pointer"
                        />
                      );
                    })}
                  </Pie>
                </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 overflow-y-auto pr-1 md:max-h-[160px]">
                {isSubcategoryView
                  ? subcategoryData.map((item, index) => (
                      <button
                        key={item.subcategory_name}
                        type="button"
                        onClick={() =>
                          onOpenSubcategory("expense", selectedCategory!, item.subcategory_name)
                        }
                        className="flex w-full items-start gap-2 text-left text-xs"
                      >
                        <span
                          className="mt-1 inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: getSubcategorySliceColor(index) }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{item.subcategory_name}</p>
                          <p className="text-muted-foreground">
                            {formatCurrencyAmount(item.total, currency)} ({item.percentage.toLocaleString("es-AR", {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                            })}%)
                          </p>
                        </div>
                      </button>
                    ))
                  : expensesByCategory.map((item, index) => (
                      <button
                        key={item.category_name}
                        type="button"
                        onClick={() => onSelectCategory(item.category_name)}
                        className="flex w-full items-start gap-2 text-left text-xs"
                      >
                        <span
                          className="mt-1 inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: getCategoryColorForName(item.category_name, index) }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{[getCategoryEmojiForName(item.category_name), item.category_name].filter(Boolean).join(" ")}</p>
                          <p className="text-muted-foreground">
                            {formatCurrencyAmount(item.total, currency)} ({item.percentage.toLocaleString("es-AR", {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                            })}%)
                          </p>
                        </div>
                      </button>
                    ))}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{incomeDonutTitle}</h2>
            {isIncomeSubcategoryView && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={onClearIncomeCategory}
              >
                ← Volver
              </Button>
            )}
          </div>
          {incomeChartData.length === 0 ? (
            <div className="mt-4 flex h-[250px] flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border text-sm text-muted-foreground md:h-[280px]">
              <span>{incomeDonutEmptyState}</span>
              {isIncomeSubcategoryView && incomeCategoryHasRecords && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenSubcategory("income", selectedIncomeCategory!, null)}
                >
                  Ver registros sin subcategoría
                </Button>
              )}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3">
              <div className="h-[220px] w-full md:h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip
                    formatter={(value) => tooltipCurrencyFormatter(value, currency)}
                    contentStyle={{
                      border: "1px solid var(--border)",
                      borderRadius: "8px",
                      background: "var(--card)",
                    }}
                  />
                  <Pie
                    data={incomeChartData}
                    dataKey="total"
                    nameKey={incomeDonutNameKey}
                    innerRadius="50%"
                    outerRadius="78%"
                    paddingAngle={2}
                  >
                    {incomeChartData.map((item, index) => {
                      const catName = isIncomeSubcategoryView ? selectedIncomeCategory! : (item as StatsCategoryExpenseItem).category_name;
                      return (
                        <Cell
                          key={index}
                          fill={isIncomeSubcategoryView ? getSubcategorySliceColor(index) : getCategoryColorForName(catName, index)}
                          onClick={
                            isIncomeSubcategoryView
                              ? () =>
                                  onOpenSubcategory(
                                    "income",
                                    selectedIncomeCategory!,
                                    (item as StatsSubcategoryExpenseItem).subcategory_name,
                                  )
                              : () => onSelectIncomeCategory((item as StatsCategoryExpenseItem).category_name)
                          }
                          className="cursor-pointer"
                        />
                      );
                    })}
                  </Pie>
                </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 overflow-y-auto pr-1 md:max-h-[160px]">
                {isIncomeSubcategoryView
                  ? incomeSubcategoryData.map((item, index) => (
                      <button
                        key={item.subcategory_name}
                        type="button"
                        onClick={() =>
                          onOpenSubcategory("income", selectedIncomeCategory!, item.subcategory_name)
                        }
                        className="flex w-full items-start gap-2 text-left text-xs"
                      >
                        <span
                          className="mt-1 inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: getSubcategorySliceColor(index) }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{item.subcategory_name}</p>
                          <p className="text-muted-foreground">
                            {formatCurrencyAmount(item.total, currency)} ({item.percentage.toLocaleString("es-AR", {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                            })}%)
                          </p>
                        </div>
                      </button>
                    ))
                  : incomeByCategory.map((item, index) => (
                      <button
                        key={item.category_name}
                        type="button"
                        onClick={() => onSelectIncomeCategory(item.category_name)}
                        className="flex w-full items-start gap-2 text-left text-xs"
                      >
                        <span
                          className="mt-1 inline-block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: getCategoryColorForName(item.category_name, index) }}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{[getCategoryEmojiForName(item.category_name), item.category_name].filter(Boolean).join(" ")}</p>
                          <p className="text-muted-foreground">
                            {formatCurrencyAmount(item.total, currency)} ({item.percentage.toLocaleString("es-AR", {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                            })}%)
                          </p>
                        </div>
                      </button>
                    ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="mt-4 rounded-lg border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">Evolución de 6 meses</h2>
        <div className="mt-4 h-[250px] w-full md:h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={lineAndBarData}
              margin={{ top: 8, right: 12, left: 18, bottom: 8 }}
            >
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" stroke="var(--muted-foreground)" />
              <YAxis
                stroke="var(--muted-foreground)"
                width={52}
                tickFormatter={(value: number) => formatCompactNumber(value)}
              />
              <Tooltip
                formatter={(value) => tooltipCurrencyFormatter(value, currency)}
                contentStyle={{
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  background: "var(--card)",
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line name="Ingresos" type="monotone" dataKey="total_income" stroke="var(--chart-1)" strokeWidth={2} />
              <Line name="Gastos" type="monotone" dataKey="total_expenses" stroke="var(--chart-5)" strokeWidth={2} />
              <Line name="Balance neto" type="monotone" dataKey="net_balance" stroke="var(--chart-2)" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="mt-4 rounded-lg border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">Ingresos vs gastos por mes</h2>
        <div className="mt-4 h-[280px] w-full md:h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={lineAndBarData}
              margin={{ top: 8, right: 12, left: 18, bottom: 8 }}
            >
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="label" stroke="var(--muted-foreground)" />
              <YAxis
                stroke="var(--muted-foreground)"
                width={52}
                tickFormatter={(value: number) => formatCompactNumber(value)}
              />
              <Tooltip
                formatter={(value) => tooltipCurrencyFormatter(value, currency)}
                contentStyle={{
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  background: "var(--card)",
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar name="Ingresos" dataKey="total_income" fill="var(--chart-1)" radius={[5, 5, 0, 0]} />
              <Bar name="Gastos" dataKey="total_expenses" fill="var(--chart-5)" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </>
  );
}

export default function StatsPage() {
  const navigate = useNavigate();
  const { currency } = useCurrency();
  const [month, setMonth] = useState(getCurrentMonth);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedIncomeCategory, setSelectedIncomeCategory] = useState<string | null>(null);

  const { data, isLoading, isError, refetch, isFetching } = useStats(month, currency);
  const { data: categories = [] } = useCategories();

  const handleOpenSubcategory = (
    transactionType: "expense" | "income",
    categoryName: string,
    subcategoryName: string | null,
  ) => {
    if (categories.length === 0) {
      return;
    }

    const category = categories.find(
      (item) => item.type === transactionType && item.name === categoryName,
    );
    const subcategory = subcategoryName
      ? category?.subcategories.find((item) => item.name === subcategoryName)
      : undefined;

    navigate("/transactions", {
      state: {
        month,
        types: [transactionType],
        categoryIds: [category?.id ?? NONE_FILTER_VALUE],
        subcategoryIds: [subcategory?.id ?? NONE_FILTER_VALUE],
      },
    });
  };

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <CurrencyToggle
          onChange={() => {
            setSelectedCategory(null);
            setSelectedIncomeCategory(null);
          }}
        />
      </div>

      <div className="mb-6 flex items-center justify-between border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              setSelectedCategory(null);
              setSelectedIncomeCategory(null);
              setMonth((prev) => shiftMonth(prev, -1));
            }}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-base font-semibold capitalize">{formatMonthLabel(month)}</h1>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              setSelectedCategory(null);
              setSelectedIncomeCategory(null);
              setMonth((prev) => shiftMonth(prev, 1));
            }}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        {isFetching && !isLoading && <span className="text-xs text-muted-foreground">Actualizando...</span>}
      </div>

      {isError ? (
        <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
          <p>No pudimos cargar las estadísticas.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            Reintentar
          </Button>
        </div>
      ) : isLoading || !data ? (
        <>
          <CardsSkeleton />
          <div className="mt-4">
            <ChartsSkeleton />
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <MetricCard
              label="Balance neto"
              total={data.summary.net_balance}
              delta={data.summary.net_balance_delta_pct}
              metric="balance"
              currency={currency}
            />
            <MetricCard
              label="Gastos"
              total={data.summary.total_expenses}
              delta={data.summary.expenses_delta_pct}
              metric="expenses"
              currency={currency}
            />
            <MetricCard
              label="Ingresos"
              total={data.summary.total_income}
              delta={data.summary.income_delta_pct}
              metric="income"
              currency={currency}
            />
          </div>

          <div className="mt-4">
            <BudgetsSection />
          </div>

          <div className="mt-4">
            <StatsCharts
              expensesByCategory={data.expenses_by_category}
              expensesBySubcategory={data.expenses_by_subcategory}
              incomeByCategory={data.income_by_category}
              incomeBySubcategory={data.income_by_subcategory}
              monthlySeries={data.monthly_series}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onClearCategory={() => setSelectedCategory(null)}
              selectedIncomeCategory={selectedIncomeCategory}
              onSelectIncomeCategory={setSelectedIncomeCategory}
              onClearIncomeCategory={() => setSelectedIncomeCategory(null)}
              onOpenSubcategory={handleOpenSubcategory}
              currency={currency}
              categories={categories}
            />
          </div>
        </>
      )}
    </div>
  );
}
