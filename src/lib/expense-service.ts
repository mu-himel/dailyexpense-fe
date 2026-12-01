import { api } from "@/lib/api";

export type ExpenseItemCost = {
  id: string | number;
  /** Product snapshot returned by the backend. */
  item: { name: string; unit: string } | null;
  qty: number | null;
  unitPrice: number | null;
  totalPrice: number | null;
};

export type ExpenseRecord = {
  id?: string | number;
  currentDate?: string;
  totalCost?: number;
  itemCostList?: ExpenseItemCost[];
};

export type DailyExpense = ExpenseRecord & {
  id: string | number;
  currentDate: string;
  itemCostList: ExpenseItemCost[];
};

export type MonthlyExpenseDetail = {
  numberOfMonth: number;
  year: number;
  budgetAmount: number;
  dailyExpenseList: DailyExpense[];
};

/**
 * Fetches the daily expense groups for a month.
 *
 * `month` is 1-based, matching the backend's `numberOfMonth` field.
 *
 * The backend currently wraps the groups in a `MonthlyExpenseDetail` object,
 * but a bare array is also accepted so the caller does not depend on the
 * wrapper staying in place.
 */
export async function listExpenses(
  month: number,
  year: number,
): Promise<DailyExpense[]> {
  const response = await api.get<MonthlyExpenseDetail | DailyExpense[]>(
    "/expense",
    { month, year },
  );

  return Array.isArray(response) ? response : (response.dailyExpenseList ?? []);
}

export async function createExpense(
  currentDate: string,
): Promise<ExpenseRecord | undefined> {
  const { data, status } = await api.postWithStatus<ExpenseRecord>(
    "/expense",
    {
      currentDate,
      itemCostList: [],
    },
  );

  if (status !== 201) {
    throw new Error(`Unexpected response status: ${status}`);
  }

  return data;
}
