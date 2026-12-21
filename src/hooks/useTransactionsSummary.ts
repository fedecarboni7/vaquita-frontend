import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../api";
import type { ExpenseSummaryResponse } from "../types/transaction";
import {
  appendTransactionPageFilterParams,
  type TransactionPageFilterParams,
} from "./useTransactions";

export interface UseTransactionsSummaryParams extends TransactionPageFilterParams {
  month: string; // 'YYYY-MM'
}

function normalizeParams(
  params: UseTransactionsSummaryParams,
): UseTransactionsSummaryParams {
  return {
    month: params.month,
    types: [...(params.types ?? [])].sort(),
    accountIds: [...(params.accountIds ?? [])].sort(),
    categoryIds: [...(params.categoryIds ?? [])].sort(),
    subcategoryIds: [...(params.subcategoryIds ?? [])].sort(),
    uncategorized: params.uncategorized ?? false,
    noSubcategory: params.noSubcategory ?? false,
    search: params.search?.trim() ? params.search : undefined,
  };
}

function buildSummarySearchParams(params: UseTransactionsSummaryParams): string {
  const sp = new URLSearchParams();
  sp.set("month", params.month);
  appendTransactionPageFilterParams(sp, params);

  return sp.toString();
}

export function useTransactionsSummary(params: UseTransactionsSummaryParams) {
  const normalizedParams = normalizeParams(params);

  return useQuery({
    queryKey: ["transactions", "summary", normalizedParams],
    queryFn: () =>
      apiFetch<ExpenseSummaryResponse>(
        `/expenses/summary?${buildSummarySearchParams(normalizedParams)}`,
      ),
    enabled: Boolean(params.month),
    placeholderData: (previousData, previousQuery) => {
      const previousParams = previousQuery?.queryKey[2] as
        | UseTransactionsSummaryParams
        | undefined;
      return previousParams?.month === params.month ? previousData : undefined;
    },
  });
}
