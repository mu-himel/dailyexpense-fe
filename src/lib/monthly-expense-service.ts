import { api } from "@/lib/api";

export type MonthlyExpense = {
  /** 1-based month, as expected by the backend. */
  month: number;
  year: number;
  budgetAmount: number;
};

export type MonthlyExpenseRecord = {
  /** Row id, present when the backend returns it. */
  id?: string | number;
  numberOfMonth: number;
  year: number;
  budgetAmount: number;
};

export async function listMonthlyExpenses(
  year: number,
): Promise<MonthlyExpenseRecord[]> {
  return api.get<MonthlyExpenseRecord[]>("/monthly-expenses", { year });
}

export async function createMonthlyExpense(
  input: MonthlyExpense,
): Promise<void> {
  await api.post<unknown>("/monthly-expenses", {
    month: input.month,
    year: input.year,
    budgetAmount: input.budgetAmount,
  });
}

/**
 * Persists the budget for one month with `PATCH`.
 *
 * TODO: the backend path and payload field names for budget updates are still
 * pending. Point this at the confirmed endpoint once it is provided.
 */
export async function updateMonthlyBudget(input: {
  /** Monthly expense row id, included in the payload when present. */
  id?: string | number | null;
  numberOfMonth: number;
  year: number;
  budgetAmount: number;
}): Promise<void> {
  const hasId =
    input.id !== null && input.id !== undefined && input.id !== "";

  await api.patch<unknown>("/monthly-expenses", {
    ...(hasId ? { id: input.id } : {}),
    month: input.numberOfMonth,
    year: input.year,
    budgetAmount: input.budgetAmount,
  });
}
