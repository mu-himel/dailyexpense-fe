import { api } from "@/lib/api";

export type MonthlyExpense = {
  /** 1-based month, as expected by the backend. */
  month: number;
  year: number;
  budgetAmount: number;
};

export type MonthlyExpenseRecord = {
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
 * Persists the budget for one month.
 *
 * TODO: the backend path, method, and body field names for budget updates are
 * still pending. Point this at the confirmed endpoint once it is provided.
 */
export async function updateMonthlyBudget(input: {
  numberOfMonth: number;
  year: number;
  budgetAmount: number;
}): Promise<void> {
  await api.patch<unknown>("/monthly-expenses", {
    month: input.numberOfMonth,
    year: input.year,
    budgetAmount: input.budgetAmount,
  });
}
