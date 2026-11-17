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
